-- ─── Murotal Studio AI — Supabase Database Schema ────────────────────────────
-- Run this in the Supabase SQL editor to initialize the database.
--
-- Tables:
--   jobs           — one row per audio processing job
--   ayah_segments  — detected ayahs produced by the pipeline
--   audio_files    — metadata about uploaded audio

-- ─── jobs ─────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS jobs (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    status          TEXT        NOT NULL DEFAULT 'queued'
                                CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
    audio_path      TEXT        NOT NULL,       -- Supabase Storage path: audio/{job_id}.ext
    surah           INTEGER     CHECK (surah BETWEEN 1 AND 114),
    srt_path        TEXT,                       -- Storage path after completion: srt/{job_id}.srt
    error_message   TEXT,
    retry_count     INTEGER     NOT NULL DEFAULT 0,
    locked_at       TIMESTAMPTZ,               -- set when worker claims the job
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── ayah_segments ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS ayah_segments (
    id              UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id          UUID             NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    ayah            INTEGER          NOT NULL,
    surah           INTEGER          NOT NULL,
    start_time      DOUBLE PRECISION NOT NULL,  -- seconds
    end_time        DOUBLE PRECISION NOT NULL,  -- seconds
    text_ar         TEXT             NOT NULL,
    text_latin      TEXT             NOT NULL DEFAULT '',
    translation     TEXT             NOT NULL DEFAULT '',
    confidence      DOUBLE PRECISION NOT NULL DEFAULT 0,
    transcription   TEXT             NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

-- ─── audio_files ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS audio_files (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id          UUID        NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    file_name       TEXT        NOT NULL,
    file_size       BIGINT      NOT NULL,
    storage_path    TEXT        NOT NULL,
    content_type    TEXT        NOT NULL DEFAULT 'audio/mpeg',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_jobs_status       ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at   ON jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_segments_job_id   ON ayah_segments(job_id);
CREATE INDEX IF NOT EXISTS idx_segments_timing   ON ayah_segments(job_id, start_time ASC);
CREATE INDEX IF NOT EXISTS idx_audio_files_job   ON audio_files(job_id);

-- ─── Auto-update updated_at on jobs ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION _set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS jobs_set_updated_at ON jobs;
CREATE TRIGGER jobs_set_updated_at
    BEFORE UPDATE ON jobs
    FOR EACH ROW EXECUTE FUNCTION _set_updated_at();

-- ─── Row Level Security ───────────────────────────────────────────────────────
-- The service_role key bypasses RLS automatically.
-- Enable RLS so that the anon key cannot access these tables directly.

ALTER TABLE jobs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE ayah_segments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE audio_files    ENABLE ROW LEVEL SECURITY;

-- Explicitly grant full access to the service role (belt-and-suspenders).
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'jobs' AND policyname = 'service_role_all_jobs'
    ) THEN
        CREATE POLICY service_role_all_jobs
            ON jobs FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'ayah_segments' AND policyname = 'service_role_all_segments'
    ) THEN
        CREATE POLICY service_role_all_segments
            ON ayah_segments FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'audio_files' AND policyname = 'service_role_all_audio'
    ) THEN
        CREATE POLICY service_role_all_audio
            ON audio_files FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;
