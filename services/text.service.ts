import type { Ayah, SurahMeta } from '@/types'

/**
 * Fetch a single ayah by surah + ayah number.
 * Placeholder — wire up to Quran API (e.g. api.quran.com).
 */
export async function fetchAyah(surah: number, ayah: number): Promise<Ayah | null> {
  // TODO: GET https://api.quran.com/api/v4/verses/by_key/{surah}:{ayah}
  console.log(`fetchAyah(${surah}, ${ayah})`)
  return null
}

/**
 * Fetch all ayahs for a surah.
 */
export async function fetchSurah(surah: number): Promise<Ayah[]> {
  // TODO: GET https://api.quran.com/api/v4/verses/by_chapter/{surah}
  console.log(`fetchSurah(${surah})`)
  return []
}

/**
 * Fetch surah metadata list.
 */
export async function fetchSurahList(): Promise<SurahMeta[]> {
  // TODO: GET https://api.quran.com/api/v4/chapters
  return []
}
