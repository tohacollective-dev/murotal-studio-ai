"""
Murotal Studio AI — Pipeline Orchestrator
==========================================

High-level entry point used by both the CLI and the Next.js API route.

Usage (Python):
    from pipeline import detect_ayahs
    results = detect_ayahs("recitation.mp3", surah=1)

Usage (CLI):
    python -m pipeline.main recitation.mp3 --surah 1
    python -m pipeline.main recitation.mp3 --surah 1 --dataset quran_full.json

Output:
    JSON array of DetectedAyah dicts:
    [
      {
        "ayah": 1, "surah": 1,
        "start": 0.0, "end": 5.2,
        "text_ar": "بِسۡمِ ٱللَّهِ...",
        "text_latin": "Bismillāhir-raḥmānir-raḥīm",
        "translation": "Dengan nama Allah...",
        "confidence": 0.87,
        "transcription": "بسم الله الرحمن الرحيم"
      },
      ...
    ]
"""
from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path
from typing import List, Optional

from pipeline.data.quran_loader import load_quran, load_quran_surah
from pipeline.services.preprocessing import preprocess_audio
from pipeline.services.transcription import transcribe_audio
from pipeline.services.normalization import normalize_segments
from pipeline.services.matching import match_segments
from pipeline.services.merging import merge_results
from pipeline.services.postprocessing import fix_timestamps
from pipeline.models.types import DetectedAyah

logger = logging.getLogger(__name__)


# ─── Public API ───────────────────────────────────────────────────────────────

def detect_ayahs(
    audio_path: str | Path,
    *,
    surah: Optional[int] = None,
    dataset: Optional[str | Path] = None,
) -> List[DetectedAyah]:
    """
    Full end-to-end pipeline: audio → detected ayahs with timestamps.

    Args:
        audio_path: Path to the recitation audio file (MP3, WAV, M4A…).
        surah:      If provided, only match against this surah's ayahs.
                    If None, search across all ayahs in the dataset.
        dataset:    Path to a full-Quran JSON file.  If None, uses the
                    embedded sample (Al-Fatiha + Al-Ikhlas).

    Returns:
        Sorted list of DetectedAyah with clean, non-overlapping timestamps.

    Pipeline:
        0. Preprocess → resample to 16 kHz mono (if pydub available)
        1. Transcribe → List[TranscribedSegment]
        2. Normalize  → text_normalized populated on each segment
        3. Load Quran → List[QuranAyah] (filtered by surah if given)
        4. Match      → List[MatchResult]
        5. Merge      → List[DetectedAyah]
        6. Post-process → timestamps fixed, overlaps resolved
    """
    audio_path = Path(audio_path)
    t0 = time.monotonic()

    # 0. Preprocess audio (optional — no-op if pydub not installed)
    processed_path, was_converted = preprocess_audio(audio_path)
    tmp_to_delete: Optional[Path] = processed_path if was_converted else None

    try:
        # 1. Transcribe
        segments = transcribe_audio(processed_path)
        if not segments:
            logger.warning("No segments returned by transcription for %s", audio_path.name)
            return []

        # 2. Normalize transcription text
        segments = normalize_segments(segments)

        # 3. Load Quran reference
        if surah is not None:
            ayahs = load_quran_surah(surah, dataset)
        else:
            ayahs = load_quran(dataset)

        if not ayahs:
            logger.error("No ayahs loaded (surah=%s, dataset=%s)", surah, dataset)
            return []

        translation_map = {
            f"{a.surah}:{a.ayah}": a.translation
            for a in ayahs
        }

        # 4. Match segments → ayahs
        match_results = match_segments(segments, ayahs)
        if not match_results:
            logger.warning(
                "No segments matched any ayah (tried %d segments against %d ayahs)",
                len(segments), len(ayahs),
            )
            return []

        # 5. Merge consecutive same-ayah results
        detected = merge_results(match_results, translation_map)

        # 6. Fix timestamps (overlaps, ordering, rounding)
        detected = fix_timestamps(detected)

        elapsed = time.monotonic() - t0
        logger.info(
            "Pipeline complete: %d ayahs detected in %.1fs",
            len(detected), elapsed,
        )
        return detected

    finally:
        # Always clean up the temp preprocessed file if we created one
        if tmp_to_delete and tmp_to_delete.exists():
            try:
                tmp_to_delete.unlink()
            except OSError:
                pass


# ─── CLI ──────────────────────────────────────────────────────────────────────

def _build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="python -m pipeline.main",
        description="Detect Quran ayahs in a murotal audio file.",
    )
    p.add_argument("audio", help="Path to the audio file (MP3, WAV, M4A…)")
    p.add_argument(
        "--surah", type=int, default=None,
        help="Surah number to restrict matching (1–114). Default: all surahs.",
    )
    p.add_argument(
        "--dataset", default=None,
        help="Path to full-Quran JSON dataset. Default: embedded sample.",
    )
    p.add_argument(
        "--pretty", action="store_true",
        help="Pretty-print JSON output.",
    )
    return p


def main() -> None:
    parser = _build_parser()
    args = parser.parse_args()

    try:
        results = detect_ayahs(
            args.audio,
            surah=args.surah,
            dataset=args.dataset,
        )
    except FileNotFoundError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
    except RuntimeError as exc:
        print(f"Pipeline error: {exc}", file=sys.stderr)
        sys.exit(2)

    output = [r.to_dict() for r in results]
    indent = 2 if args.pretty else None
    print(json.dumps(output, ensure_ascii=False, indent=indent))


if __name__ == "__main__":
    main()
