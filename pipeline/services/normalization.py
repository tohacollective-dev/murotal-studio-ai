"""
Arabic text normalization service.

Converts raw Whisper Arabic output into a canonical form suitable for
fuzzy matching against the Quran dataset.  Both the transcription AND
the reference text are normalized using the same function so the
comparison is apples-to-apples.

Normalization steps (order matters):
  1. Remove tashkeel / harakat (U+064B-U+0670) and Quranic extended marks
     (U+06D6-U+06ED — e.g. the small high sukun used in Uthmanic script)
  2. Remove tatweel / kashida (U+0640)
  3. Normalize alef variants (U+0622 U+0623 U+0625 U+0671 → bare alef U+0627)
  4. Normalize alef-maqsura (U+0649 → U+064A)  — configurable
  5. Normalize ta-marbouta  (U+0629 → U+0647)  — configurable
  6. Remove non-Arabic, non-space characters
  7. Collapse whitespace

Usage:
    from pipeline.services.normalization import normalize_arabic
    clean = normalize_arabic("\\u0628\\u0650\\u0633\\u06e1\\u0645\\u0650 \\u0671\\u0644\\u0644\\u064e\\u0651\\u0647\\u0650")
    # "\\u0628\\u0633\\u0645 \\u0627\\u0644\\u0644\\u0647"  (bismi allah)

    # Batch normalize all segments in-place
    from pipeline.services.normalization import normalize_segments
    segments = normalize_segments(segments)
"""
from __future__ import annotations

import re
import unicodedata
from typing import List

from pipeline.models.types import TranscribedSegment
from pipeline import config


# ─── Unicode ranges ───────────────────────────────────────────────────────────

# Standard Arabic tashkeel (U+064B–U+0670) plus Quranic extended annotation
# marks (U+06D6–U+06ED).  The Uthmanic script fonts use U+06E1 (small high
# dotless sukun) and related characters that fall outside the standard range.
_TASHKEEL = re.compile(
    "[ً-ٰۖ-ۭ]"
)

# Tatweel / kashida (U+0640)
_TATWEEL = re.compile("ـ")

# Alef variants → bare alef (U+0627)
# U+0622 (alef with madda), U+0623 (alef with hamza above),
# U+0625 (alef with hamza below), U+0671 (alef wasla)
_ALEF_VARIANTS = re.compile("[آأإٱ]")

# Alef-maqsura (U+0649) → ya (U+064A)
_ALEF_MAQSURA = re.compile("ى")

# Ta-marbouta (U+0629) → ha (U+0647)
_TA_MARBOUTA = re.compile("ة")

# Non-Arabic, non-space characters.
# Keep Arabic Extended block U+0600–U+06FF and whitespace; strip the rest.
_NON_ARABIC = re.compile("[^؀-ۿ\s]")

# Collapse multiple whitespace characters
_MULTI_SPACE = re.compile(r"\s+")


# ─── Core function ────────────────────────────────────────────────────────────

def normalize_arabic(
    text: str,
    *,
    normalize_ta_marbouta: bool = config.NORMALIZE_TA_MARBOUTA,
    normalize_alef_maqsura: bool = config.NORMALIZE_ALEF_MAQSURA,
) -> str:
    """
    Return the normalized form of an Arabic string.

    Steps applied:
      - Remove all diacritics (tashkeel + Quranic extended marks)
      - Remove tatweel (kashida elongation mark)
      - Normalize alef variants → bare alef
      - Optionally: alef-maqsura → ya
      - Optionally: ta-marbouta → ha
      - Strip non-Arabic characters and collapse whitespace

    Args:
        text:                   Raw Arabic string (may include tashkeel)
        normalize_ta_marbouta:  Replace U+0629 with U+0647 (default from config)
        normalize_alef_maqsura: Replace U+0649 with U+064A (default from config)

    Returns:
        Cleaned Arabic string with only bare Arabic letters and spaces.
    """
    if not text:
        return ""

    # 1. Unicode NFC — consolidate any decomposed characters first
    t = unicodedata.normalize("NFC", text)

    # 2. Remove tashkeel (standard + Quranic extended)
    t = _TASHKEEL.sub("", t)

    # 3. Remove tatweel
    t = _TATWEEL.sub("", t)

    # 4. Normalize alef variants
    t = _ALEF_VARIANTS.sub("ا", t)

    # 5. Alef-maqsura → ya
    if normalize_alef_maqsura:
        t = _ALEF_MAQSURA.sub("ي", t)

    # 6. Ta-marbouta → ha
    if normalize_ta_marbouta:
        t = _TA_MARBOUTA.sub("ه", t)

    # 7. Strip non-Arabic, non-space characters
    t = _NON_ARABIC.sub("", t)

    # 8. Collapse whitespace
    t = _MULTI_SPACE.sub(" ", t).strip()

    return t


# ─── Batch helper ─────────────────────────────────────────────────────────────

def normalize_segments(
    segments: List[TranscribedSegment],
) -> List[TranscribedSegment]:
    """
    Populate ``text_normalized`` on every segment in-place.

    Returns the same list (mutated) for convenience.
    """
    for seg in segments:
        seg.text_normalized = normalize_arabic(seg.text)
    return segments
