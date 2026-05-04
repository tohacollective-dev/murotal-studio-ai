export const APP_NAME = 'Murotal Studio AI'

export const SUPPORTED_AUDIO_TYPES = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']
export const MAX_AUDIO_SIZE_MB = 200

export const EXPORT_RESOLUTIONS = {
  '720p':  { width: 1280, height: 720  },
  '1080p': { width: 1920, height: 1080 },
  '4K':    { width: 3840, height: 2160 },
} as const

export const DEFAULT_EXPORT_CONFIG = {
  format:             'mp4'  as const,
  resolution:         '1080p' as const,
  includeArabic:      true,
  includeLatin:       true,
  includeTranslation: true,
  outputFileName:     'murotal-output',
}
