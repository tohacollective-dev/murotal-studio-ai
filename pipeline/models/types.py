"""
Shared data models for the ayah detection pipeline.
All dataclasses are immutable-friendly and JSON-serialisable via asdict().
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import List, Optional


# ─── Transcription layer ──────────────────────────────────────────────────────

@dataclass
class Word:
    """A single word with its precise start/end timestamps from Whisper."""
    word:  str
    start: float   # seconds
    end:   float   # seconds


@dataclass
class TranscribedSegment:
    """
    One segment produced by the Whisper transcription service.
    `text_normalized` is populated by the normalization service.
    """
    id:               int
    start:            float          # seconds
    end:              float          # seconds
    text:             str            # raw Whisper output (may include tashkeel)
    text_normalized:  str = ""       # set after normalization
    words:            List[Word] = field(default_factory=list)

    @property
    def duration(self) -> float:
        return self.end - self.start


# ─── Quran dataset layer ──────────────────────────────────────────────────────

@dataclass
class QuranAyah:
    """One Quran verse as loaded from the dataset."""
    surah:              int
    ayah:               int
    text_ar:            str    # original Arabic with full tashkeel
    text_ar_normalized: str    # normalized for comparison (no tashkeel)
    text_latin:         str    # Latin transliteration
    translation:        str = ""  # optional translation (e.g. Bahasa Indonesia)

    @property
    def global_index(self) -> str:
        """Unique string key, e.g. "1:3"."""
        return f"{self.surah}:{self.ayah}"


# ─── Matching layer ───────────────────────────────────────────────────────────

@dataclass
class MatchResult:
    """
    A transcribed segment that has been matched to a Quran ayah.
    `confidence` is the composite similarity score (0.0 – 1.0).
    """
    ayah:          int
    surah:         int
    start:         float   # seconds
    end:           float   # seconds
    text_ar:       str
    text_latin:    str
    confidence:    float
    transcription: str     # original Whisper text for this segment

    def to_dict(self) -> dict:
        return asdict(self)


# ─── Final output ─────────────────────────────────────────────────────────────

@dataclass
class DetectedAyah:
    """
    Final output element after matching and merging.
    This is what the Next.js API returns to the frontend.
    """
    ayah:          int
    surah:         int
    start:         float   # seconds
    end:           float   # seconds
    text_ar:       str
    text_latin:    str
    translation:   str
    confidence:    float
    transcription: str     # full merged transcription text

    def to_dict(self) -> dict:
        return asdict(self)

    @staticmethod
    def from_match(m: MatchResult, translation: str = "") -> "DetectedAyah":
        return DetectedAyah(
            ayah=m.ayah,
            surah=m.surah,
            start=m.start,
            end=m.end,
            text_ar=m.text_ar,
            text_latin=m.text_latin,
            translation=translation,
            confidence=m.confidence,
            transcription=m.transcription,
        )
