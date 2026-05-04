export type ExportFormat = 'mp4' | 'webm'
export type ExportResolution = '720p' | '1080p' | '4K'
export type ExportStatus = 'idle' | 'processing' | 'done' | 'error'

export interface ExportConfig {
  format: ExportFormat
  resolution: ExportResolution
  includeArabic: boolean
  includeLatin: boolean
  includeTranslation: boolean
  outputFileName: string
}

export interface ExportJob {
  id: string
  config: ExportConfig
  status: ExportStatus
  progressPercent: number
  outputUrl?: string
  createdAt: Date
}
