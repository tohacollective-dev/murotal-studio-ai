"""
Pipeline configuration — single source of truth for all tuneable parameters.
Override via environment variables or pass kwargs to the high-level API.
"""
from pathlib import Path
import os
import logging

# ─── Paths ────────────────────────────────────────────────────────────────────

ROOT_DIR    = Path(__file__).parent
DATA_DIR    = ROOT_DIR / "data"
QURAN_SAMPLE_PATH = DATA_DIR / "quran_sample.json"

# ─── Transcription ────────────────────────────────────────────────────────────

# Whisper model size: tiny | base | small | medium | large-v3
# "medium" gives the best Arabic accuracy/speed trade-off on CPU
WHISPER_MODEL      = os.getenv("WHISPER_MODEL",    "medium")
WHISPER_LANGUAGE   = os.getenv("WHISPER_LANGUAGE", "ar")        # Arabic
WHISPER_DEVICE     = os.getenv("WHISPER_DEVICE",   "cpu")        # "cuda" if GPU available
WHISPER_COMPUTE    = os.getenv("WHISPER_COMPUTE",  "int8")       # int8 = fastest on CPU
WHISPER_BEAM_SIZE  = int(os.getenv("WHISPER_BEAM_SIZE", "5"))
WHISPER_VAD        = os.getenv("WHISPER_VAD", "true").lower() == "true"

# Minimum audio segment duration (seconds) — shorter segments are skipped
MIN_SEGMENT_DURATION = 0.3

# ─── Preprocessing ────────────────────────────────────────────────────────────

# Target sample rate and channel count for Whisper (its native format)
AUDIO_SAMPLE_RATE = 16000   # Hz
AUDIO_CHANNELS    = 1       # mono

# ─── Normalization ────────────────────────────────────────────────────────────

# Whether to normalize ta-marbouta (ة → ه)
# Helpful for matching but slightly lossy — safe to keep True
NORMALIZE_TA_MARBOUTA = True

# Whether to normalize alef-maqsura (ى → ي)
NORMALIZE_ALEF_MAQSURA = True

# ─── Matching ─────────────────────────────────────────────────────────────────

# Composite score below this threshold → segment is unmatched / skipped
# Raised from 0.25 to 0.35 to reduce false-positive matches
MATCH_MIN_SCORE = 0.35

# Window of ayahs to search around the current sequential position
MATCH_WINDOW = 35

# Look-back when advancing the window (handles segment-ayah overlap)
MATCH_LOOKBACK = 5

# Scoring weights — must sum to 1.0
# SCORE_WEIGHT_TRIGRAM:     character-level Jaccard similarity
# SCORE_WEIGHT_WORD:        directional word overlap (transcript → reference)
# SCORE_WEIGHT_WORD_JACCARD: symmetric word-level Jaccard
# SCORE_WEIGHT_LENGTH:      penalise extreme length mismatches
SCORE_WEIGHT_TRIGRAM      = 0.40
SCORE_WEIGHT_WORD         = 0.30
SCORE_WEIGHT_WORD_JACCARD = 0.20
SCORE_WEIGHT_LENGTH       = 0.10

# ─── Merging ──────────────────────────────────────────────────────────────────

# Maximum time gap (seconds) between two segments of the same ayah
# If gap is larger, treat as separate occurrences
MERGE_MAX_GAP_SECONDS = 2.0

# ─── Post-processing ─────────────────────────────────────────────────────────

# Decimal places to round start/end timestamps (0.001 = 1ms resolution)
TIMESTAMP_ROUND_PLACES = 3

# Minimum ayah duration in final output (seconds); shorter entries are dropped
TIMESTAMP_MIN_DURATION = 0.2

# Minimum gap enforced between consecutive ayah end and next start (seconds)
TIMESTAMP_OVERLAP_MARGIN = 0.02

# ─── Logging ──────────────────────────────────────────────────────────────────

_LOG_LEVEL = os.getenv("PIPELINE_LOG_LEVEL", "WARNING")
logging.basicConfig(
    level=getattr(logging, _LOG_LEVEL.upper(), logging.WARNING),
    format="%(levelname)s [pipeline.%(module)s] %(message)s",
)
