"""
SRT file generator — Python counterpart to utils/srt.ts.

Produces UTF-8 SRT content from a list of detected ayah dicts.
The output format is identical to the TypeScript version so that SRT files
from both systems are interchangeable.

SRT block format:
    1
    00:00:00,000 --> 00:00:05,200
    بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ

    2
    00:00:05,200 --> 00:00:09,800
    ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ
"""
from __future__ import annotations

from typing import List


# ─── Timestamp formatting ─────────────────────────────────────────────────────

def _format_srt_time(seconds: float) -> str:
    """
    Convert seconds (float) to SRT timestamp string: HH:MM:SS,mmm

    Clamps negative values to zero so degenerate timestamps never produce
    negative SRT times.
    """
    safe     = max(0.0, seconds)
    total_ms = round(safe * 1000)
    ms = total_ms % 1000
    s  = (total_ms // 1000) % 60
    m  = (total_ms // 60_000) % 60
    h  = total_ms // 3_600_000
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


# ─── Line splitting ───────────────────────────────────────────────────────────

def _split_long_line(text: str, max_chars: int = 60) -> str:
    """
    Break *text* at word boundaries so no line exceeds *max_chars* characters.
    Arabic and Latin text are handled identically (split on spaces).
    """
    if len(text) <= max_chars:
        return text

    words:   list[str] = text.split(" ")
    lines:   list[str] = []
    current: str       = ""

    for word in words:
        candidate = f"{current} {word}" if current else word
        if len(candidate) > max_chars and current:
            lines.append(current)
            current = word
        else:
            current = candidate

    if current:
        lines.append(current)

    return "\n".join(lines)


# ─── Public API ───────────────────────────────────────────────────────────────

def generate_srt(
    segments: List[dict],
    *,
    include_arabic:      bool = True,
    include_latin:       bool = True,
    include_translation: bool = False,
    max_line_chars:      int  = 60,
) -> str:
    """
    Build a complete SRT file string from a list of detected ayah dicts.

    Args:
        segments:            List of dicts with keys: ayah, surah, start, end,
                             text_ar, text_latin, translation.
        include_arabic:      Include the Arabic text line (default True).
        include_latin:       Include Latin transliteration (default True).
        include_translation: Include translation (default False).
        max_line_chars:      Wrap lines longer than this many characters.

    Returns:
        UTF-8 SRT string (no BOM — browsers / players handle UTF-8 directly).
    """
    if not segments:
        return ""

    # Sort by start time; ensure end is always after start.
    ordered = sorted(segments, key=lambda s: s["start"])

    blocks: list[str] = []

    for i, seg in enumerate(ordered, start=1):
        start = seg["start"]
        end   = max(seg["end"], start + 0.1)   # minimum 100 ms duration

        lines: list[str] = []
        if include_arabic and seg.get("text_ar"):
            lines.append(_split_long_line(seg["text_ar"], max_line_chars))
        if include_latin and seg.get("text_latin"):
            lines.append(_split_long_line(seg["text_latin"], max_line_chars))
        if include_translation and seg.get("translation"):
            lines.append(_split_long_line(seg["translation"], max_line_chars))

        if not lines:
            lines.append(f"Ayah {seg.get('ayah', i)}")

        blocks.append(
            f"{i}\n"
            f"{_format_srt_time(start)} --> {_format_srt_time(end)}\n"
            + "\n".join(lines)
        )

    return "\n\n".join(blocks)
