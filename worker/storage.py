"""
Supabase Storage client for the Murotal worker.

Provides:
  download_audio(storage_path) → local Path (caller must delete when done)
  upload_srt(job_id, srt_content) → storage_path string
"""
from __future__ import annotations

import logging
import os
import tempfile
from pathlib import Path
from typing import Any, Optional

logger = logging.getLogger(__name__)

BUCKET = os.getenv("STORAGE_BUCKET_NAME", "murotal-audio")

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


def download_audio(storage_path: str) -> Path:
    """
    Download the audio file at *storage_path* to a temporary local file.

    Returns the Path of the temp file.  The caller is responsible for
    deleting it after use (worker/main.py does this in the finally block).
    """
    logger.info("Downloading audio from storage: %s", storage_path)
    client = _get_client()

    data: bytes = client.storage.from_(BUCKET).download(storage_path)

    suffix = Path(storage_path).suffix or ".mp3"
    tmp = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
    tmp.write(data)
    tmp.flush()
    tmp.close()

    local_path = Path(tmp.name)
    logger.info(
        "Audio saved to %s (%d bytes)", local_path, local_path.stat().st_size
    )
    return local_path


def upload_srt(job_id: str, srt_content: str) -> str:
    """
    Upload UTF-8 SRT content to Supabase Storage.

    Returns the storage path (e.g. 'srt/{job_id}.srt') which is stored
    in the jobs table and later converted to a signed URL on demand.
    """
    client = _get_client()
    path   = f"srt/{job_id}.srt"
    data   = srt_content.encode("utf-8")

    # upsert=True is safe: each job_id is unique, but a retry might re-upload.
    client.storage.from_(BUCKET).upload(
        path,
        data,
        {"content-type": "text/plain; charset=utf-8", "upsert": "true"},
    )

    logger.info("SRT uploaded to storage: %s (%d bytes)", path, len(data))
    return path
