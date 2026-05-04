import type { ExportConfig, ExportJob } from '@/types'

/**
 * Kick off a video export job.
 * Returns a job record — poll getExportJob() for progress.
 */
export async function startExportJob(config: ExportConfig): Promise<ExportJob> {
  // TODO: POST /api/export/start
  const job: ExportJob = {
    id:              crypto.randomUUID(),
    config,
    status:          'processing',
    progressPercent: 0,
    createdAt:       new Date(),
  }
  return job
}

/**
 * Poll the status of an ongoing export job.
 */
export async function getExportJob(_jobId: string): Promise<ExportJob | null> {
  // TODO: GET /api/export/status/{jobId}
  return null
}
