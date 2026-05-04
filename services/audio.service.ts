import type { AudioFile, AudioRegion } from '@/types'
import { SUPPORTED_AUDIO_TYPES, MAX_AUDIO_SIZE_MB } from '@/utils/constants'

export function validateAudioFile(file: File): string | null {
  if (!SUPPORTED_AUDIO_TYPES.includes(file.type)) {
    return `Unsupported format. Accepted: ${SUPPORTED_AUDIO_TYPES.join(', ')}`
  }
  if (file.size > MAX_AUDIO_SIZE_MB * 1024 * 1024) {
    return `File exceeds ${MAX_AUDIO_SIZE_MB} MB limit.`
  }
  return null
}

export function createAudioFileRecord(file: File, url: string, durationMs: number): AudioFile {
  return {
    id:          crypto.randomUUID(),
    name:        file.name,
    url,
    durationMs,
    sizeBytes:   file.size,
    uploadedAt:  new Date(),
  }
}

/**
 * Placeholder — will call the AI analysis endpoint.
 * Returns detected ayah regions from the audio.
 */
export async function analyzeAudio(_audioUrl: string): Promise<AudioRegion[]> {
  // TODO: POST to /api/audio/analyze
  return []
}
