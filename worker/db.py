"""
Supabase database operations for the Murotal worker.

All writes use the service-role key which bypasses RLS.
Job locking uses an optimistic UPDATE WHERE status='queued' to prevent
duplicate processing when the queue delivers a message more than once.
"""
from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Optional

logger = logging.getLogger(__name__)

MAX_RETRIES = 3

_client: Optional[Any] = None


def _get_client() -> Any:
    global _client
    if _client is None:
        try:
            from supabase import create_client
        except ImportError as exc:
            raise RuntimeError(
                "The 'supabase' package is required. "
                "Install it with: pip install supabase"
            ) from exc

        url = os.environ.get("SUPABASE_URL")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        if not url or not key:
            raise RuntimeError(
                "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set."
            )
        _client = create_client(url, key)
    return _client


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ─── Reads ────────────────────────────────────────────────────────────────────

def get_job(job_id: str) -> Optional[dict]:
    """Fetch the full job row. Returns None if not found."""
    result = _get_client().table("jobs").select("*").eq("id", job_id).execute()
    return result.data[0] if result.data else None


# ─── Job lifecycle ────────────────────────────────────────────────────────────

def lock_job(job_id: str) -> Optional[dict[str, Any]]:
    """
    Atomically transition a job from 'queued' → 'processing'.

    Uses a conditional UPDATE (WHERE status='queued') so that two workers
    racing on the same job_id will each get exactly one row back or none.

    Returns the updated job row if the lock was acquired, None otherwise.
    """
    result = (
        _get_client()
        .table("jobs")
        .update({"status": "processing", "locked_at": _now(), "updated_at": _now()})
        .eq("id", job_id)
        .eq("status", "queued")   # conditional — only update if still queued
        .execute()
    )

    if not result.data:
        logger.warning(
            "Could not lock job %s — already claimed or not in queued state", job_id
        )
        return None

    logger.info("Locked job %s", job_id)
    return result.data[0]


def complete_job(job_id: str, segments: list[dict], srt_path: str) -> None:
    """
    Persist detected ayah segments and mark the job as completed.
    Inserts segments in a single batch for efficiency.
    """
    client = _get_client()

    if segments:
        rows = [
            {
                "job_id":       job_id,
                "ayah":         s["ayah"],
                "surah":        s["surah"],
                "start_time":   s["start"],
                "end_time":     s["end"],
                "text_ar":      s["text_ar"],
                "text_latin":   s.get("text_latin", ""),
                "translation":  s.get("translation", ""),
                "confidence":   s.get("confidence", 0.0),
                "transcription": s.get("transcription", ""),
            }
            for s in segments
        ]
        client.table("ayah_segments").insert(rows).execute()
        logger.info("Inserted %d ayah segments for job %s", len(rows), job_id)

    client.table("jobs").update(
        {"status": "completed", "srt_path": srt_path, "updated_at": _now()}
    ).eq("id", job_id).execute()

    logger.info("Job %s marked as completed (srt=%s)", job_id, srt_path)


def fail_job(job_id: str, error_message: str, current_retry_count: int) -> bool:
    """
    Record a processing failure.

    If retries remain, reset the job to 'queued' so the worker can re-enqueue
    it.  Otherwise mark it permanently as 'failed'.

    Returns True when the job was reset to 'queued' (caller should re-enqueue).
    """
    new_count  = current_retry_count + 1
    will_retry = new_count < MAX_RETRIES
    new_status = "queued" if will_retry else "failed"

    _get_client().table("jobs").update(
        {
            "status":        new_status,
            "error_message": error_message,
            "retry_count":   new_count,
            "locked_at":     None,
            "updated_at":    _now(),
        }
    ).eq("id", job_id).execute()

    if will_retry:
        logger.warning(
            "Job %s failed (attempt %d/%d) — will retry: %s",
            job_id, new_count, MAX_RETRIES, error_message,
        )
    else:
        logger.error(
            "Job %s permanently failed after %d attempts: %s",
            job_id, new_count, error_message,
        )

    return will_retry
