"""
Post-processing — validates and repairs timestamps after the merge step.

Problems addressed:
  1. Overlapping timestamps  — end[i] > start[i+1]
  2. Non-sequential ordering — start times not monotonically increasing
  3. Floating-point drift    — rounds to stable millisecond precision
  4. Degenerate entries      — end ≤ start or duration < minimum threshold
"""
from __future__ import annotations

import logging
from typing import List

from pipeline.models.types import DetectedAyah
from pipeline import config

logger = logging.getLogger(__name__)


def fix_timestamps(ayahs: List[DetectedAyah]) -> List[DetectedAyah]:
    """
    Enforce clean, non-overlapping, sequentially ordered timestamps.

    Steps applied in order:
      1. Sort by start time (guards against rare out-of-order merge output)
      2. Round start/end to TIMESTAMP_ROUND_PLACES decimal places
      3. Clamp degenerate entries where end ≤ start
      4. Trim any overlap so end[i] < start[i+1] - TIMESTAMP_OVERLAP_MARGIN
      5. Drop entries shorter than TIMESTAMP_MIN_DURATION

    Args:
        ayahs: Merged DetectedAyah list — may contain overlaps or float noise.

    Returns:
        Cleaned list, sorted by start time.
    """
    if not ayahs:
        return []

    places  = config.TIMESTAMP_ROUND_PLACES
    min_dur = config.TIMESTAMP_MIN_DURATION
    margin  = config.TIMESTAMP_OVERLAP_MARGIN

    # 1. Sort by start time
    ayahs = sorted(ayahs, key=lambda a: a.start)

    # 2. Round timestamps
    for a in ayahs:
        a.start = round(a.start, places)
        a.end   = round(a.end,   places)

    # 3. Clamp degenerate entries (end ≤ start)
    for a in ayahs:
        if a.end <= a.start:
            logger.warning(
                "Ayah %d:%d end (%s) ≤ start (%s) — extending to minimum duration",
                a.surah, a.ayah, a.end, a.start,
            )
            a.end = round(a.start + min_dur, places)

    # 4. Resolve overlaps between consecutive ayahs
    for i in range(len(ayahs) - 1):
        curr = ayahs[i]
        nxt  = ayahs[i + 1]
        if curr.end > nxt.start - margin:
            trimmed = round(nxt.start - margin, places)
            if trimmed > curr.start:
                if curr.end != trimmed:
                    logger.debug(
                        "Trimming overlap: ayah %d:%d end %s → %s",
                        curr.surah, curr.ayah, curr.end, trimmed,
                    )
                curr.end = trimmed
            else:
                logger.warning(
                    "Cannot resolve overlap for ayah %d:%d without zeroing its duration",
                    curr.surah, curr.ayah,
                )

    # 5. Drop entries below minimum duration
    valid   = [a for a in ayahs if round(a.end - a.start, places) >= min_dur]
    dropped = len(ayahs) - len(valid)
    if dropped:
        logger.info(
            "Dropped %d ayah(s) with duration < %ss after timestamp repair",
            dropped,
            min_dur,
        )

    return valid
