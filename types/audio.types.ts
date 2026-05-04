export type AudioStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'error'

export interface AudioFile {
  id: string
  name: string
  url: string
  durationMs: number
  sizeBytes: number
  uploadedAt: Date
}

export interface AudioRegion {
  id: string
  startMs: number
  endMs: number
  label?: string
}
