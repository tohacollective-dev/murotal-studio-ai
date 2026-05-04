"""
Murotal Worker — background job processor for audio analysis.

Lifecycle:
    1. BLPOP a job_id from the Redis queue (blocks up to 30 s then loops)
    2. Atomically lock the job (queued → processing) — skip if already locked
    3. Download the audio file from Supabase Storage to a temp file
    4. Run the ayah detection pipeline (detect_ayahs)
    5. Generate the SRT file content
    6. Upload the SRT to Supabase Storage
    7. Persist ayah segments + mark job as completed
    8. On any error: record failure and re-enqueue if retries remain
    9. Always clean up the local temp audio file

Run:
    python -m worker.main          (from the backend/ directory)

Required environment variables:
    SUPABASE_URL
    SUPABASE_SERVICE_ROLE_KEY
    UPSTASH_REDIS_NATIVE_URL       (standard Redis URL, not the REST URL)
    STORAGE_BUCKET_NAME            (default: murotal-audio)

Optional:
    WHISPER_MODEL                  (default: small)
    PIPELINE_LOG_LEVEL             (default: INFO)
    QURAN_DATASET_PATH             (default: embedded sample)
"""
from __future__ import annotations

import logging
import os
import signal
import sys
import time
from pathlib import Path

# ─── Ensure the pipeline package is importable ───────────────────────────────
# When run as `python -m worker.main` from backend/, this is already on sys.path.
# This guard handles direct invocation from other directories.
_BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from pipeline import detect_ayahs
from worker.db import lock_job, complete_job, fail_job
from worker.queue import pop_job_id, push_job_id
from worker.srt import generate_srt
from worker.storage import download_audio, upload_srt

# ─── Logging ──────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=getattr(
        logging,
        os.getenv("PIPELINE_LOG_LEVEL", "INFO").upper(),
        logging.INFO,
    ),
    format="%(asctime)s %(levelname)-8s [%(name)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("worker")

# ─── Graceful shutdown ────────────────────────────────────────────────────────

_shutdown = False


def _on_signal(sig: int, _frame: object) -> None:
    global _shutdown
    logger.info("Received signal %d — finishing current job then shutting down", sig)
    _shutdown = True


signal.signal(signal.SIGTERM, _on_signal)
signal.signal(signal.SIGINT,  _on_signal)


# ─── Job processor ────────────────────────────────────────────────────────────

def process_job(job_id: str) -> None:
    """
    Run the full processing pipeline for one job.
    All exceptions are caught here so the worker loop never crashes.
    """
    logger.info("Starting job %s", job_id)

    # 1. Lock the job — prevents duplicate processing on queue redelivery.
    job = lock_job(job_id)
    if not job:
        logger.warning("Job %s could not be locked — skipping", job_id)
        return

    audio_path: Path | None = None

    try:
        # 2. Download audio from Supabase Storage to a local temp file.
        audio_path = download_audio(job["audio_path"])

        # 3. Run the ayah detection pipeline.
        surah   = int(job["surah"]) if job.get("surah") else None
        dataset = os.getenv("QURAN_DATASET_PATH") or None   # None → embedded sample

        logger.info("Running detection pipeline (surah=%s, model=%s)", surah, os.getenv("WHISPER_MODEL", "small"))
        results = detect_ayahs(audio_path, surah=surah, dataset=dataset)
        logger.info("Pipeline complete — %d ayahs detected", len(results))

        segments = [r.to_dict() for r in results]

        # 4. Generate SRT content.
        srt_content = generate_srt(
            segments,
            include_arabic=True,
            include_latin=True,
            include_translation=False,
        )

        # 5. Upload the SRT file.
        srt_path = upload_srt(job_id, srt_content)

        # 6. Persist results and mark job as completed.
        complete_job(job_id, segments, srt_path)
        logger.info("Job %s completed successfully", job_id)

    except Exception as exc:
        logger.error("Job %s failed: %s", job_id, exc, exc_info=True)

        retry_count = job.get("retry_count", 0)
        should_retry = fail_job(job_id, str(exc), retry_count)

        if should_retry:
            push_job_id(job_id)
            logger.info(
                "Job %s re-queued for retry (%d/%d)",
                job_id, retry_count + 1, 3,
            )

    finally:
        # Always remove the temp audio file regardless of outcome.
        if audio_path and audio_path.exists():
            try:
                audio_path.unlink()
            except OSError as e:
                logger.warning("Could not delete temp file %s: %s", audio_path, e)


# ─── Main loop ────────────────────────────────────────────────────────────────

def main() -> None:
    logger.info(
        "Murotal worker started (whisper=%s, device=%s)",
        os.getenv("WHISPER_MODEL", "small"),
        os.getenv("WHISPER_DEVICE", "cpu"),
    )

    consecutive_errors = 0

    while not _shutdown:
        try:
            job_id = pop_job_id(timeout=30)
            if job_id:
                consecutive_errors = 0
                process_job(job_id)
            # If job_id is None the BLPOP timed out — loop and try again.

        except KeyboardInterrupt:
            break
        except Exception as exc:
            # Guard the outer loop against unexpected errors (e.g. Redis blip).
            consecutive_errors += 1
            backoff = min(60, 2 ** consecutive_errors)
            logger.error(
                "Worker loop error #%d — backing off %ds: %s",
                consecutive_errors, backoff, exc, exc_info=True,
            )
            time.sleep(backoff)

    logger.info("Worker shutdown complete")


if __name__ == "__main__":
    main()
