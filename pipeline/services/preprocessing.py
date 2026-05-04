"""
Audio preprocessing — converts audio to Whisper's optimal input format.

Why this matters:
  Whisper expects 16 kHz mono PCM.  Feeding it stereo or high-sample-rate audio
  wastes memory and can degrade word-timestamp accuracy.  This step normalises
  the audio before transcription.

Graceful degradation:
  If pydub or ffmpeg is not installed the function returns the original path
  unchanged so the rest of the pipeline continues unaffected.
"""
from __future__ import annotations

import logging
import tempfile
from pathlib import Path
from typing import Tuple

from pipeline import config

logger = logging.getLogger(__name__)


def preprocess_audio(audio_path: Path) -> Tuple[Path, bool]:
    """
    Convert audio to 16 kHz mono WAV for optimal Whisper accuracy.

    Args:
        audio_path: Source audio file (any format pydub/ffmpeg supports).

    Returns:
        ``(processed_path, was_converted)`` tuple.
        *was_converted* is True when a new temp file was created.
        The caller must delete ``processed_path`` when *was_converted* is True.
    """
    try:
        from pydub import AudioSegment  # type: ignore
    except ImportError:
        logger.debug("pydub not installed — skipping audio preprocessing")
        return audio_path, False

    try:
        audio = AudioSegment.from_file(str(audio_path))

        already_ok = (
            audio.frame_rate == config.AUDIO_SAMPLE_RATE
            and audio.channels == config.AUDIO_CHANNELS
        )
        if already_ok:
            logger.debug(
                "Audio already %d Hz mono — no preprocessing needed",
                config.AUDIO_SAMPLE_RATE,
            )
            return audio_path, False

        audio = audio.set_frame_rate(config.AUDIO_SAMPLE_RATE)
        audio = audio.set_channels(config.AUDIO_CHANNELS)

        tmp = Path(tempfile.mktemp(suffix=".wav"))
        audio.export(str(tmp), format="wav")

        logger.info(
            "Preprocessed %s → %s (%d Hz mono)",
            audio_path.name,
            tmp.name,
            config.AUDIO_SAMPLE_RATE,
        )
        return tmp, True

    except Exception as exc:  # noqa: BLE001
        logger.warning(
            "Audio preprocessing failed (%s) — falling back to original file", exc
        )
        return audio_path, False
