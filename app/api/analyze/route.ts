/**
 * POST /api/analyze
 *
 * Accepts a multipart/form-data upload with:
 *   - audio:  File    — the murotal recitation audio (MP3, WAV)
 *   - surah:  string  — (optional) surah number 1–114
 *
 * Returns immediately with a job ID. Processing happens asynchronously
 * in the Render background worker. Poll GET /api/jobs/:job_id for results.
 *
 * Response (202 Accepted):
 *   { "job_id": "uuid" }
 *
 * Response (error):
 *   { "error": "human-readable message" }
 */

import { NextRequest, NextResponse } from 'next/server'
import { createJob, isJobFailure, validateAudioUpload } from '@/lib/jobs'

// Allow up to 30 s on Vercel for the upload + DB write.
// The heavy processing happens in the Render worker, not here.
export const maxDuration = 30

export async function POST(req: NextRequest) {
  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return jsonError('Could not parse request body', 400)
  }

  const validation = validateAudioUpload(
    formData.get('audio'),
    formData.get('surah'),
  )

  if ('error' in validation) {
    return jsonError(validation.error, validation.status)
  }

  const result = await createJob(validation.audioFile, validation.surah)

  if (isJobFailure(result)) {
    return jsonError(result.error, result.status)
  }

  return NextResponse.json({ job_id: result.jobId }, { status: 202 })
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}
