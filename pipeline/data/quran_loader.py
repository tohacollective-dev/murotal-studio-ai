"""
Quran dataset loader.

Loads ayah data from JSON and returns QuranAyah dataclass instances with
pre-normalized text for matching.  Two sources are supported:

  1. Embedded sample (quran_sample.json) — Al-Fatiha + Al-Ikhlas.
     Used for development and unit tests.

  2. External full-Quran JSON file — supplied by the caller.
     Expected schema: list of objects with keys:
       surah, ayah, text_ar, text_latin, translation (optional)

Usage:
    from pipeline.data.quran_loader import load_quran, load_quran_surah

    # All ayahs from the embedded sample
    all_ayahs = load_quran()

    # Filtered to one surah
    fatiha = load_quran_surah(1)

    # From an external file
    full_quran = load_quran("/path/to/quran_full.json")
    surah_2 = load_quran_surah(2, source="/path/to/quran_full.json")
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pipeline.models.types import QuranAyah
from pipeline.services.normalization import normalize_arabic
from pipeline import config

# Default: embedded sample bundled alongside this module
_DEFAULT_SOURCE = config.QURAN_SAMPLE_PATH


# ─── Public API ───────────────────────────────────────────────────────────────

def load_quran(source: str | Path | None = None) -> List[QuranAyah]:
    """
    Load all ayahs from *source* (or the embedded sample if None).

    Results are cached per resolved path so repeated calls are free.
    Normalization is applied once at load time.

    Args:
        source: Path to a JSON file.  If None, the embedded sample is used.

    Returns:
        Sorted list of QuranAyah (by surah then ayah number).

    Raises:
        FileNotFoundError: if *source* does not exist.
        ValueError: if the JSON is malformed or missing required keys.
    """
    path = Path(source) if source else _DEFAULT_SOURCE
    return _load_cached(str(path.resolve()))


def load_quran_surah(
    surah: int,
    source: str | Path | None = None,
) -> List[QuranAyah]:
    """
    Return all ayahs for a single surah, ordered by ayah number.

    Args:
        surah:  Surah number (1–114).
        source: Optional path to a full-Quran JSON file.

    Returns:
        Filtered list of QuranAyah for the requested surah.
    """
    all_ayahs = load_quran(source)
    return [a for a in all_ayahs if a.surah == surah]


# ─── Caching ──────────────────────────────────────────────────────────────────

@lru_cache(maxsize=4)
def _load_cached(resolved_path: str) -> List[QuranAyah]:
    """Load and cache ayahs from a resolved absolute path."""
    path = Path(resolved_path)
    if not path.exists():
        raise FileNotFoundError(f"Quran dataset not found: {path}")

    with path.open(encoding="utf-8") as f:
        raw = json.load(f)

    if not isinstance(raw, list):
        raise ValueError(f"Expected a JSON array in {path}, got {type(raw).__name__}")

    ayahs: List[QuranAyah] = []
    for i, item in enumerate(raw):
        _validate_item(item, i)
        text_ar = item["text_ar"]
        ayahs.append(QuranAyah(
            surah              = int(item["surah"]),
            ayah               = int(item["ayah"]),
            text_ar            = text_ar,
            text_ar_normalized = normalize_arabic(text_ar),
            text_latin         = item.get("text_latin", ""),
            translation        = item.get("translation", ""),
        ))

    # Sort by surah → ayah so callers can rely on ordering
    ayahs.sort(key=lambda a: (a.surah, a.ayah))
    return ayahs


def _validate_item(item: dict, index: int) -> None:
    """Raise ValueError with a helpful message if required keys are missing."""
    required = ("surah", "ayah", "text_ar")
    missing  = [k for k in required if k not in item]
    if missing:
        raise ValueError(
            f"Quran dataset entry #{index} is missing keys: {missing}. "
            f"Got: {list(item.keys())}"
        )
