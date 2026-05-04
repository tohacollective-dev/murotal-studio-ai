"""
Transcription service — wraps faster-whisper to produce timestamped segments.

Usage:
    from pipeline.services.transcription import transcribe_audio
    segments = transcribe_audio("recitation.mp3")

Returns List[TranscribedSegment] with word-level timestamps when available.
Falls back gracefully if faster-whisper is not installed.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import List, Optional

from pipeline.models.types import TranscribedSegment, Word
from pipeline import config

logger = logging.getLogger(__name__)

# ─── Optional import ─────────────────────────────────────────────────────────

try:
    from faster_whisper import WhisperModel as _WhisperModel  # type: ignore
    _FASTER_WHISPER_AVAILABLE = True
except ImportError:
    _FASTER_WHISPER_AVAILABLE = False
    _WhisperModel = None  # type: ignore


# ─── Module-level model cache (load once, reuse) ──────────────────────────────

_model_cache: Optional[object] = None
_model_cache_key: tuple = ()


def _get_model(
    model_size: str,
    device: str,
    compute_type: str,
) -> object:
    """Load and cache the WhisperModel. Reload only if settings change."""
    global _model_cache, _model_cache_key

    if not _FASTER_WHISPER_AVAILABLE:
        raise RuntimeError(
            "faster-whisper is not installed. "
            "Run: pip install faster-whisper"
        )

    key = (model_size, device, compute_type)
    if _model_cache is None or _model_cache_key != key:
        logger.info("Loading Whisper model: %s (%s/%s)", model_size, device, compute_type)
        _model_cache = _WhisperModel(
            model_size,
            device=device,
            compute_type=compute_type,
        )
        _model_cache_key = key

    return _model_cache


# ─── Public API ───────────────────────────────────────────────────────────────

def transcribe_audio(
    audio_path: str | Path,
    *,
    model_size: Optional[str] = None,
    language: Optional[str] = None,
    device: Optional[str] = None,
    compute_type: Optional[str] = None,
    beam_size: Optional[int] = None,
    vad_filter: Optional[bool] = None,
) -> List[TranscribedSegment]:
    """
    Transcribe an audio file and return a list of timestamped segments.

    Parameters default to values in config.py but can be overridden per-call.

    Args:
        audio_path:   Path to the audio file (MP3, WAV, M4A, etc.)
        model_size:   Whisper model size (tiny|base|small|medium|large-v3)
        language:     ISO-639-1 language code, e.g. "ar" for Arabic
        device:       "cpu" or "cuda"
        compute_type: "int8", "float16", etc.
        beam_size:    Beam search width (higher = more accurate, slower)
        vad_filter:   Apply Voice Activity Detection to skip silence

    Returns:
        List of TranscribedSegment, sorted by start time.

    Raises:
        RuntimeError: if faster-whisper is not installed or transcription fails.
        FileNotFoundError: if audio_path does not exist.
    """
    audio_path = Path(audio_path)
    if not audio_path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    if audio_path.stat().st_size == 0:
        raise RuntimeError(f"Audio file is empty: {audio_path}")

    _model_size = model_size   or config.WHISPER_MODEL
    _language   = language     or config.WHISPER_LANGUAGE
    _device     = device       or config.WHISPER_DEVICE
    _compute    = compute_type or config.WHISPER_COMPUTE
    _beam_size  = beam_size    if beam_size is not None else config.WHISPER_BEAM_SIZE
    _vad        = vad_filter   if vad_filter is not None else config.WHISPER_VAD

    model = _get_model(_model_size, _device, _compute)

    logger.info(
        "Transcribing %s (model=%s, lang=%s, vad=%s)",
        audio_path.name, _model_size, _language, _vad,
    )

    try:
        raw_segments, info = model.transcribe(
            str(audio_path),
            language=_language,
            beam_size=_beam_size,
            word_timestamps=True,
            vad_filter=_vad,
        )
        # Materialise the generator immediately so any decoding error surfaces here
        segments = list(raw_segments)
    except Exception as exc:
        raise RuntimeError(f"Transcription failed for {audio_path.name}: {exc}") from exc

    logger.info(
        "Transcription done: detected language=%s (prob=%.2f), audio_duration=%.1fs",
        info.language,
        info.language_probability,
        info.duration,
    )

    parsed = _parse_segments(segments)
    logger.info("Parsed %d segments (min duration %.1fs)", len(parsed), config.MIN_SEGMENT_DURATION)
    return parsed


# ─── Internal helpers ─────────────────────────────────────────────────────────

def _parse_segments(raw_segments: list) -> List[TranscribedSegment]:
    """Convert faster-whisper segment objects to our dataclass types."""
    results: List[TranscribedSegment] = []

    for seg in raw_segments:
        duration = seg.end - seg.start
        if duration < config.MIN_SEGMENT_DURATION:
            continue

        text = (seg.text or "").strip()
        if not text:
            continue

        words: List[Word] = []
        if seg.words:
            for w in seg.words:
                words.append(Word(
                    word=w.word,
                    start=float(w.start),
                    end=float(w.end),
                ))

        results.append(TranscribedSegment(
            id=seg.id,
            start=float(seg.start),
            end=float(seg.end),
            text=text,
            text_normalized="",   # populated by normalization service
            words=words,
        ))

    return results
