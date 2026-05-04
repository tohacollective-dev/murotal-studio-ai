// ─── Job status ───────────────────────────────────────────────────────────────

export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed'

// ─── Detected ayah shape returned by the status endpoint ─────────────────────

export interface DetectedAyahResult {
  ayah:          number
  surah:         number
  /** Start time in seconds */
  start:         number
  /** End time in seconds */
  end:           number
  text_ar:       string
  text_latin:    string
  translation:   string
  confidence:    number
  transcription: string
}

// ─── Job record (matches the `jobs` DB table) ─────────────────────────────────

export interface Job {
  id:            string
  status:        JobStatus
  audio_path:    string
  surah:         number | null
  srt_path:      string | null
  error_message: string | null
  retry_count:   number
  created_at:    string
  updated_at:    string
}

// ─── Status endpoint response ─────────────────────────────────────────────────

export interface JobStatusResponse {
  job_id:     string
  status:     JobStatus
  created_at: string
  updated_at: string
  /** Present when status === 'failed' */
  error?:     string
  retries?:   number
  /** Present when status === 'completed' */
  ayahs?:     DetectedAyahResult[]
  srt_url?:   string | null
}

// ─── Upload / create response ─────────────────────────────────────────────────

export interface CreateJobResponse {
  job_id: string
}
