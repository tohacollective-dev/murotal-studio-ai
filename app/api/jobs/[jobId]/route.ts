/**
 * GET /api/jobs/:jobId
 *
 * Polls the status of an async processing job.
 *
 * Response shapes:
 *
 *   Queued / Processing:
 *     { job_id, status: "queued"|"processing", created_at, updated_at }
 *
 *   Completed:
 *     { job_id, status: "completed", created_at, updated_at,
 *       ayahs: [...], srt_url: "https://..." }
 *
 *   Failed:
 *     { job_id, status: "failed", created_at, updated_at,
 *       error: "...", retries: 2 }
 *
 *   Not found:
 *     { error: "Job not found" }  (404)
 */

import { NextRequest, NextResponse } from 'next/server'
import { getSupabase, STORAGE_BUCKET } from '@/lib/supabase'
import type { JobStatusResponse } from '@/types/job.types'

export const maxDuration = 10

export async function GET(
  _req: NextRequest,
  { params }: { params: { jobId: string } },
) {
  const { jobId } = params

  if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) {
    return NextResponse.json({ error: 'Invalid job ID' }, { status: 400 })
  }

  const supabase = getSupabase()

  // Fetch the job row
  const { data: job, error: jobErr } = await supabase
    .from('jobs')
    .select('id, status, created_at, updated_at, error_message, retry_count, srt_path')
    .eq('id', jobId)
    .single()

  if (jobErr || !job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 })
  }

  const response: JobStatusResponse = {
    job_id:     job.id,
    status:     job.status,
    created_at: job.created_at,
    updated_at: job.updated_at,
  }

  if (job.status === 'failed') {
    response.error   = job.error_message ?? 'Unknown error'
    response.retries = job.retry_count
    return NextResponse.json(response)
  }

  if (job.status === 'completed') {
    // Fetch ordered ayah segments
    const { data: segments } = await supabase
      .from('ayah_segments')
      .select('ayah, surah, start_time, end_time, text_ar, text_latin, translation, confidence, transcription')
      .eq('job_id', jobId)
      .order('start_time', { ascending: true })

    response.ayahs = (segments ?? []).map(s => ({
      ayah:          s.ayah,
      surah:         s.surah,
      start:         s.start_time,
      end:           s.end_time,
      text_ar:       s.text_ar,
      text_latin:    s.text_latin,
      translation:   s.translation,
      confidence:    s.confidence,
      transcription: s.transcription,
    }))

    // Generate a 1-hour signed URL for the SRT file
    if (job.srt_path) {
      const { data: signed } = await supabase.storage
        .from(STORAGE_BUCKET)
        .createSignedUrl(job.srt_path, 3600)
      response.srt_url = signed?.signedUrl ?? null
    } else {
      response.srt_url = null
    }
  }

  return NextResponse.json(response)
}
