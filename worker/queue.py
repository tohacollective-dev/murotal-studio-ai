"""
Redis queue client for the Murotal worker.

Uses the standard `redis` package with Upstash's native Redis endpoint
(rediss://default:{token}@{host}:{port}).  This is separate from the
@upstash/redis REST client used by the Next.js API routes.

Environment variable:
    UPSTASH_REDIS_NATIVE_URL — standard Redis URL (rediss://... or redis://...)
"""
from __future__ import annotations

import logging
import os
from typing import Any, Optional

logger = logging.getLogger(__name__)

QUEUE_KEY  = "murotal:jobs"
_client: Optional[Any] = None


def _get_client() -> Any:
    global _client
    if _client is None:
        try:
            import redis as _redis_lib
        except ImportError as exc:
            raise RuntimeError(
                "The 'redis' package is required. "
                "Install it with: pip install redis"
            ) from exc

        url = os.environ.get("UPSTASH_REDIS_NATIVE_URL")
        if not url:
            raise RuntimeError(
                "UPSTASH_REDIS_NATIVE_URL is not set. "
                "Copy the 'Redis URL' (not the REST URL) from your Upstash dashboard."
            )
        _client = _redis_lib.from_url(url, decode_responses=True, socket_timeout=60)
        logger.info("Redis client connected")
    return _client


def pop_job_id(timeout: int = 30) -> Optional[str]:
    """
    Blocking pop from the head of the queue.
    Returns a job_id string, or None if the timeout elapsed with no work.
    """
    result = _get_client().blpop(QUEUE_KEY, timeout=timeout)
    if result:
        _queue_name, job_id = result
        logger.debug("Popped job %s from queue", job_id)
        return job_id
    return None


def push_job_id(job_id: str) -> None:
    """Append a job_id to the tail of the queue (used for retries)."""
    _get_client().rpush(QUEUE_KEY, job_id)
    logger.debug("Re-enqueued job %s", job_id)
