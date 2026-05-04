/**
 * POST /api/jobs
 *
 * Canonical job-creation endpoint. Identical contract to POST /api/analyze.
 * Accepts multipart/form-data { audio: File, surah?: string }.
 *
 * Response (202 Accepted):
 *   { "job_id": "uuid" }
 */

import { NextRequest, NextResponse } from 'next/server'
import { createJob, isJobFailure, validateAudioUpload } from '@/lib/jobs'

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
