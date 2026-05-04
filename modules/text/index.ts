// Components
export { default as AyahCard      } from './AyahCard'
export { default as TextPanel     } from './TextPanel'
export { default as AyahTextPanel } from './AyahTextPanel'

// Hooks
export { useAyahSync, useActiveAyahScroll } from './useAyahSync'

// Data + types
export { SURAH_AL_FATIHA, SURAH_AL_IKHLAS, MOCK_SURAHS } from './data/quranMock'
export type { AyahData, SurahData }                        from './data/quranMock'
export type { AyahTextPanelProps }                         from './AyahTextPanel'
export type { UseAyahSyncReturn }                          from './useAyahSync'
