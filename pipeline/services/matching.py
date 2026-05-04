"""
Matching service — maps normalized transcription segments to Quran ayahs.

Algorithm overview:
  1. Maintain a sequential cursor pointing to the current expected ayah.
  2. For each segment, search a window of ±MATCH_WINDOW ayahs around cursor.
  3. Score each candidate using a composite of four metrics.
  4. Accept the best scoring candidate if it exceeds MATCH_MIN_SCORE.
  5. Advance the cursor to the matched ayah.

Composite score (weights defined in config.py):
  - Trigram Jaccard    (0.40)  — character-level overlap
  - Word overlap       (0.30)  — directional: transcript words in reference
  - Word Jaccard       (0.20)  — symmetric word-level Jaccard
  - Length ratio       (0.10)  — penalise very mismatched lengths

Usage:
    from pipeline.services.matching import match_segments
    results = match_segments(segments, quran_ayahs)
"""
from __future__ import annotations

import logging
from typing import List, Optional, Set

from pipeline.models.types import TranscribedSegment, QuranAyah, MatchResult
from pipeline import config

logger = logging.getLogger(__name__)


# ─── Trigram helpers ──────────────────────────────────────────────────────────

def _trigrams(text: str) -> Set[str]:
    """Return the set of character trigrams for *text*."""
    if len(text) < 3:
        return {text} if text else set()
    return {text[i : i + 3] for i in range(len(text) - 2)}


def _trigram_jaccard(a: str, b: str) -> float:
    """Jaccard similarity of trigram sets: |A ∩ B| / |A ∪ B|."""
    ta, tb = _trigrams(a), _trigrams(b)
    if not ta and not tb:
        return 1.0
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


# ─── Word-level helpers ───────────────────────────────────────────────────────

def _word_set(text: str) -> Set[str]:
    return set(text.split())


def _word_overlap(transcript: str, reference: str) -> float:
    """
    Directional: fraction of transcript words that appear in the reference.
    Handles the common case where a short transcription matches part of a
    long ayah better than pure Jaccard would.
    """
    tw, rw = _word_set(transcript), _word_set(reference)
    if not tw:
        return 0.0
    return len(tw & rw) / len(tw)


def _word_jaccard(transcript: str, reference: str) -> float:
    """
    Symmetric Jaccard similarity at the word level: |tw ∩ rw| / |tw ∪ rw|.
    Provides a different signal from directional _word_overlap.
    """
    tw, rw = _word_set(transcript), _word_set(reference)
    if not tw and not rw:
        return 1.0
    if not tw or not rw:
        return 0.0
    return len(tw & rw) / len(tw | rw)


# ─── Length ratio ─────────────────────────────────────────────────────────────

def _length_ratio(transcript: str, reference: str) -> float:
    """
    Penalise large length mismatches.
    Returns 1.0 when lengths are equal, tapers toward 0 as they diverge.
    Uses word count as the length measure.
    """
    lt = len(transcript.split())
    lr = len(reference.split())
    if lt == 0 or lr == 0:
        return 0.0
    return min(lt, lr) / max(lt, lr)


# ─── Composite scorer ─────────────────────────────────────────────────────────

def _composite_score(transcript: str, reference: str) -> float:
    """
    Weighted composite score in [0.0, 1.0].

    Uses four complementary metrics so no single signal dominates:
      - Trigram Jaccard (char level, bidirectional)
      - Word overlap    (word level, directional transcript→ref)
      - Word Jaccard    (word level, symmetric)
      - Length ratio    (guards against extreme length mismatch)

    Weights are read from config so they can be tuned without code changes.
    """
    tg = _trigram_jaccard(transcript, reference)
    wo = _word_overlap(transcript, reference)
    wj = _word_jaccard(transcript, reference)
    lr = _length_ratio(transcript, reference)

    score = (
        config.SCORE_WEIGHT_TRIGRAM      * tg
        + config.SCORE_WEIGHT_WORD       * wo
        + config.SCORE_WEIGHT_WORD_JACCARD * wj
        + config.SCORE_WEIGHT_LENGTH     * lr
    )
    return round(score, 4)


# ─── Public API ───────────────────────────────────────────────────────────────

def match_segments(
    segments: List[TranscribedSegment],
    ayahs: List[QuranAyah],
    *,
    min_score: float = config.MATCH_MIN_SCORE,
    window: int = config.MATCH_WINDOW,
    lookback: int = config.MATCH_LOOKBACK,
) -> List[MatchResult]:
    """
    Match each transcribed segment to its most likely Quran ayah.

    Args:
        segments:  Normalized TranscribedSegment list (text_normalized set).
        ayahs:     Full list of QuranAyah for the target surah (or global).
        min_score: Minimum composite score to accept a match.
        window:    How many ayahs ahead/behind cursor to search.
        lookback:  How many positions back to start when advancing cursor.

    Returns:
        List of MatchResult for accepted segments, sorted by start time.
        Unmatched segments are dropped.
    """
    if not segments or not ayahs:
        return []

    results: List[MatchResult] = []
    cursor    = 0   # index into *ayahs* pointing at expected current position
    unmatched = 0

    for seg in segments:
        transcript = seg.text_normalized
        if not transcript:
            continue

        # Define search window: look back slightly in case of repeat/overlap,
        # look ahead generously to handle segments that span multiple ayahs.
        lo = max(0, cursor - lookback)
        hi = min(len(ayahs), cursor + window)

        best_score = -1.0
        best_ayah: Optional[QuranAyah] = None
        best_idx   = cursor

        for idx in range(lo, hi):
            ayah  = ayahs[idx]
            score = _composite_score(transcript, ayah.text_ar_normalized)
            if score > best_score:
                best_score = score
                best_ayah  = ayah
                best_idx   = idx

        if best_score < min_score or best_ayah is None:
            unmatched += 1
            logger.debug(
                "Segment [%.2f–%.2f] unmatched (best score %.3f < %.3f): %r",
                seg.start, seg.end, best_score, min_score, transcript[:40],
            )
            continue

        logger.debug(
            "Segment [%.2f–%.2f] → %d:%d (score %.3f): %r",
            seg.start, seg.end,
            best_ayah.surah, best_ayah.ayah,
            best_score, transcript[:40],
        )

        results.append(MatchResult(
            ayah          = best_ayah.ayah,
            surah         = best_ayah.surah,
            start         = seg.start,
            end           = seg.end,
            text_ar       = best_ayah.text_ar,
            text_latin    = best_ayah.text_latin,
            confidence    = best_score,
            transcription = seg.text,
        ))

        # Advance cursor to just past the matched position
        cursor = best_idx + 1

    if unmatched:
        logger.info(
            "%d of %d segments could not be matched (threshold %.2f)",
            unmatched, len(segments), min_score,
        )

    # Guarantee output is sorted by start time
    results.sort(key=lambda r: r.start)
    return results
