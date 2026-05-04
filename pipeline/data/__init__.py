# data package — exposes the loader only
from .quran_loader import load_quran, load_quran_surah

__all__ = ["load_quran", "load_quran_surah"]
