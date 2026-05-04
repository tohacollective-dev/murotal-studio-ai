export interface Ayah {
  id: string
  surah: number
  ayah: number
  arabic: string
  latin: string
  translation: string
}

export interface SurahMeta {
  number: number
  name: string
  nameArabic: string
  totalAyahs: number
  revelationType: 'Meccan' | 'Medinan'
}
