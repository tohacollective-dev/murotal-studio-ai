"""
Murotal Studio AI — Ayah Detection Pipeline
============================================

Quick usage:

    from pipeline import detect_ayahs
    results = detect_ayahs("audio.mp3", surah=1)

Each result is a dict:
    {
        "ayah":          1,
        "surah":         1,
        "start":         0.0,       # seconds
        "end":           5.2,
        "text_ar":       "بِسۡمِ ٱللَّهِ...",
        "text_latin":    "Bismillāhir-raḥmānir-raḥīm",
        "translation":   "Dengan nama Allah...",
        "confidence":    0.87,
        "transcription": "بسم الله الرحمن الرحيم"
    }
"""

from .main import detect_ayahs

__all__ = ["detect_ayahs"]
