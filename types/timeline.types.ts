import type { Ayah } from './ayah.types'

export interface TimelineSegment {
  id: string
  ayah: Ayah
  startMs: number
  endMs: number
  confidence: number // 0–1, from auto-detection
}

export interface TimelineState {
  segments: TimelineSegment[]
  totalDurationMs: number
  currentPositionMs: number
}
