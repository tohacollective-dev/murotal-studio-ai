"""
Merging service — collapses consecutive MatchResult entries for the same ayah.

Why merge?
  Whisper sometimes splits a single ayah recitation into multiple segments
  (e.g., after a natural pause mid-verse).  We want exactly one DetectedAyah
  per ayah occurrence, spanning the full time range of all its segments.

Merge rules:
  - Two consecutive results are merged if they share the same (surah, ayah) key
    AND the gap between them is ≤ MERGE_MAX_GAP_SECONDS.
  - When merging, the time span is union(start, end) and confidence is averaged.
  - Transcriptions are concatenated with a space.

Usage:
    from pipeline.services.merging import merge_results
    detected = merge_results(match_results, quran_ayahs_by_key)
"""
from __future__ import annotations

import logging
from typing import List, Dict

from pipeline.models.types import MatchResult, DetectedAyah
from pipeline import config

logger = logging.getLogger(__name__)


def merge_results(
    results: List[MatchResult],
    ayah_translations: Dict[str, str] | None = None,
    *,
    max_gap: float = config.MERGE_MAX_GAP_SECONDS,
) -> List[DetectedAyah]:
    """
    Merge consecutive same-ayah MatchResult entries and produce DetectedAyah.

    Args:
        results:           Sorted (by start time) list of MatchResult.
        ayah_translations: Optional dict mapping "surah:ayah" → translation
                           string.  If None, translation will be empty.
        max_gap:           Maximum seconds between two segments of the same
                           ayah before they are treated as separate occurrences.

    Returns:
        List of DetectedAyah, one per merged group, sorted by start time.
    """
    if not results:
        return []

    # Ensure input is sorted — match_segments guarantees this but be defensive
    results = sorted(results, key=lambda r: r.start)

    translations = ayah_translations or {}
    detected: List[DetectedAyah] = []

    group = [results[0]]

    for current in results[1:]:
        prev     = group[-1]
        same_key = (current.surah == prev.surah and current.ayah == prev.ayah)
        gap      = current.start - prev.end

        if same_key and gap <= max_gap:
            group.append(current)
        else:
            detected.append(_flush_group(group, translations))
            group = [current]

    detected.append(_flush_group(group, translations))

    logger.debug(
        "Merge: %d match results → %d detected ayahs",
        len(results), len(detected),
    )
    return detected


# ─── Internal helper ──────────────────────────────────────────────────────────

def _flush_group(
    group: List[MatchResult],
    translations: Dict[str, str],
) -> DetectedAyah:
    """Collapse a list of same-ayah MatchResult entries into one DetectedAyah."""
    first = group[0]
    last  = group[-1]

    key         = f"{first.surah}:{first.ayah}"
    translation = translations.get(key, "")
    avg_conf    = sum(r.confidence for r in group) / len(group)
    full_text   = " ".join(r.transcription for r in group)

    # Use the highest-confidence result's start/end rather than first/last
    # when a segment is clearly a better anchor for the ayah boundary.
    best = max(group, key=lambda r: r.confidence)

    return DetectedAyah(
        ayah          = first.ayah,
        surah         = first.surah,
        start         = first.start,   # chronological start of first segment
        end           = last.end,      # chronological end of last segment
        text_ar       = best.text_ar,  # from highest-confidence match
        text_latin    = best.text_latin,
        translation   = translation,
        confidence    = round(avg_conf, 4),
        transcription = full_text.strip(),
    )
