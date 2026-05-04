/**
 * Shared job-creation logic used by both /api/analyze and /api/jobs.
 *
 * Flow:
 *   1. Upload audio buffer to Supabase Storage (no local filesystem write)
 *   2. Insert job record into the `jobs` table
 *   3. Push job_id to Upstash Redis queue
 *   4. Return { jobId }
 *
 * On any failure after a successful upload, the orphaned storage object
 * is cleaned up before returning the error.
 */

import { randomUUID } from 'crypto'
import { getSupabase, STORAGE_BUCKET } from './supabase'
import { getRedis, JOBS_QUEUE } from './redis'

export interface CreateJobSuccess {
  jobId: string
}

export interface CreateJobFailure {
  error:  string
  status: number
}

export type CreateJobResult = CreateJobSuccess | CreateJobFailure

export function isJobFailure(r: CreateJobResult): r is CreateJobFailure {
  return 'error' in r
}

export async function createJob(
  audioFile: File,
  surah: number | null,
): Promise<CreateJobResult> {
  const supabase = getSupabase()
  const redis    = getRedis()

  const jobId       = randomUUID()
  const ext         = (audioFile.name.split('.').pop() ?? 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '')
  const storagePath = `audio/${jobId}.${ext}`

  // 1. Stream audio buffer directly to Supabase Storage — no temp file needed.
  let buffer: Buffer
  try {
    buffer = Buffer.from(await audioFile.arrayBuffer())
  } catch {
    return { error: 'Failed to read uploaded file', status: 500 }
  }

  const { error: uploadErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, buffer, {
      contentType: audioFile.type || 'audio/mpeg',
      upsert:      false,
    })

  if (uploadErr) {
    return { error: `Storage upload failed: ${uploadErr.message}`, status: 500 }
  }

  // 2. Create the job record. Clean up the upload if DB write fails.
  const { error: dbErr } = await supabase
    .from('jobs')
    .insert({
      id:         jobId,
      status:     'queued',
      audio_path: storagePath,
      surah:      surah ?? null,
    })

  if (dbErr) {
    await supabase.storage
      .from(STORAGE_BUCKET)
      .remove([storagePath])
      .catch(() => undefined)
    return { error: `Database write failed: ${dbErr.message}`, status: 500 }
  }

  // 3. Enqueue job_id (append to tail; worker pops from head).
  try {
    await redis.rpush(JOBS_QUEUE, jobId)
  } catch (redisErr) {
    // Queue failure is non-fatal — the job exists in DB and can be retried
    // manually. Log and continue rather than rolling back the entire upload.
    console.error('[jobs] Redis enqueue failed for job', jobId, redisErr)
  }

  return { jobId }
}

// ─── Validation helpers (shared across routes) ────────────────────────────────

const MAX_BYTES = 200 * 1024 * 1024  // 200 MB

export function validateAudioUpload(
  audioFile: unknown,
  surahRaw: unknown,
): { error: string; status: number } | { audioFile: File; surah: number | null } {
  if (!audioFile || typeof audioFile === 'string') {
    return { error: "Missing 'audio' file field", status: 400 }
  }

  const file = audioFile as File

  if (file.size === 0) {
    return { error: 'Uploaded file is empty', status: 400 }
  }

  if (file.size > MAX_BYTES) {
    return {
      error:  `File too large (${(file.size / 1_048_576).toFixed(1)} MB). Max 200 MB.`,
      status: 413,
    }
  }

  let surah: number | null = null
  if (surahRaw !== null && surahRaw !== undefined && String(surahRaw).trim() !== '') {
    surah = parseInt(String(surahRaw), 10)
    if (isNaN(surah) || surah < 1 || surah > 114) {
      return { error: 'Invalid surah number — must be between 1 and 114', status: 400 }
    }
  }

  return { audioFile: file, surah }
}
