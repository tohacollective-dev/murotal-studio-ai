'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ExportConfig }   from '@/types'
import type { AyahData }       from '@/modules/text'
import type { TemplateConfig } from '@/types/template.types'
import { DEFAULT_EXPORT_CONFIG, EXPORT_RESOLUTIONS } from '@/utils/constants'
import { useVideoGenerator }   from './useVideoGenerator'
import { renderFrameToDataURL } from './renderFrame'
import SRTExportButton          from './SRTExportButton'
import { cn }                  from '@/utils/cn'
import Card                    from '@/components/ui/Card'
import Button                  from '@/components/ui/Button'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VideoExporterProps {
  audioUrl:   string | null
  ayahs:      AyahData[]
  surahName:  string
  template:   TemplateConfig
}

// ─── Phase labels ─────────────────────────────────────────────────────────────

const PHASE_LABEL: Record<string, string> = {
  idle:          'Ready to generate',
  loading_fonts: 'Loading fonts…',
  rendering:     'Rendering frame…',
  encoding:      'Encoding video…',
  done:          'Video ready!',
  error:         'Generation failed',
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function VideoExporter({
  audioUrl,
  ayahs,
  surahName,
  template,
}: VideoExporterProps) {
  const [config, setConfig] = useState<ExportConfig>(DEFAULT_EXPORT_CONFIG)

  const { phase, progress, videoUrl, mimeType, errorMsg, generate, reset } =
    useVideoGenerator()

  const isRunning = phase === 'loading_fonts' || phase === 'rendering' || phase === 'encoding'
  const canStart  = ayahs.length > 0 && !isRunning && phase !== 'done'

  // ── Live canvas preview — regenerates when template/layers/ayah changes ───
  const previewUrl = useMemo(() => {
    if (!ayahs.length) return null
    const { width, height } = EXPORT_RESOLUTIONS[config.resolution]
    // Render at 50% to keep it light
    return renderFrameToDataURL({
      ayah:       ayahs[0],
      surahName,
      totalAyahs: ayahs.length,
      template,
      layers: {
        arabic:      config.includeArabic,
        latin:       config.includeLatin,
        translation: config.includeTranslation,
      },
      width:  Math.round(width  / 2),
      height: Math.round(height / 2),
      progressPct: 0,
    })
  }, [ayahs, surahName, template, config.resolution,
      config.includeArabic, config.includeLatin, config.includeTranslation])

  // Reset when template or ayahs change mid-session
  useEffect(() => {
    if (phase === 'done') reset()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, ayahs])

  async function handleGenerate() {
    await generate({ audioUrl, ayahs, surahName, template, config })
  }

  function handleDownload() {
    if (!videoUrl) return
    const ext  = mimeType?.includes('mp4') ? 'mp4' : 'webm'
    const name = `${config.outputFileName}.${ext}`
    const a    = document.createElement('a')
    a.href     = videoUrl
    a.download = name
    a.click()
  }

  function toggle(key: keyof Pick<ExportConfig, 'includeArabic' | 'includeLatin' | 'includeTranslation'>) {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <Card className="flex flex-col gap-5">

      {/* ── Section header ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Video Generator</p>
        {phase === 'done' && (
          <button
            onClick={reset}
            className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
          >
            Reset
          </button>
        )}
      </div>

      {/* ── Live canvas preview ─────────────────────────────────────────── */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Frame preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-xs text-slate-600">No ayahs loaded</p>
          </div>
        )}

        {/* Encoding overlay */}
        {isRunning && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 backdrop-blur-sm">
            <Spinner />
            <p className="text-xs font-medium text-white">
              {PHASE_LABEL[phase]}
            </p>
            <p className="tabular-nums text-xs text-slate-400">{progress}%</p>
          </div>
        )}

        {/* Done overlay */}
        {phase === 'done' && videoUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
                <path d="M4 10.5L8 14.5L16 6.5" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <p className="text-xs font-medium text-emerald-400">Video ready</p>
          </div>
        )}
      </div>

      {/* ── Progress bar ────────────────────────────────────────────────── */}
      {(isRunning || phase === 'done') && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-500">{PHASE_LABEL[phase]}</span>
            <span className="tabular-nums text-[10px] text-slate-500">{progress}%</span>
          </div>
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-border">
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full transition-all duration-300',
                phase === 'done' ? 'bg-emerald-500' : 'bg-brand-500',
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* ── Error ───────────────────────────────────────────────────────── */}
      {phase === 'error' && errorMsg && (
        <div className="rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-2 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {/* ── Settings (hidden while running) ─────────────────────────────── */}
      {phase !== 'encoding' && phase !== 'loading_fonts' && phase !== 'rendering' && (
        <>
          {/* Resolution */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Resolution
            </label>
            <select
              value={config.resolution}
              disabled={phase === 'done'}
              onChange={(e) =>
                setConfig((p) => ({ ...p, resolution: e.target.value as ExportConfig['resolution'] }))
              }
              className="rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
            >
              {(['720p', '1080p'] as const).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Text layers */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Text Layers
            </label>
            {(
              [
                ['includeArabic',      'Arabic'],
                ['includeLatin',       'Latin'],
                ['includeTranslation', 'Translation'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-300"
              >
                <input
                  type="checkbox"
                  checked={config[key]}
                  disabled={phase === 'done'}
                  onChange={() => toggle(key)}
                  className="h-3.5 w-3.5 accent-brand-500"
                />
                {label}
              </label>
            ))}
          </div>

          {/* SRT export */}
          <SRTExportButton
            ayahs={ayahs}
            surahName={surahName}
            layers={{
              arabic:      config.includeArabic,
              latin:       config.includeLatin,
              translation: config.includeTranslation,
            }}
          />

          {/* Audio note */}
          <div className={cn(
            'flex items-center gap-2 rounded-lg px-3 py-2 text-[10px]',
            audioUrl
              ? 'bg-emerald-950/40 text-emerald-400'
              : 'bg-surface-border/30 text-slate-500',
          )}>
            <span>{audioUrl ? '🎵' : '🔇'}</span>
            <span>{audioUrl ? 'Audio will be mixed into video' : 'No audio — upload a file to include it'}</span>
          </div>
        </>
      )}

      {/* ── Action buttons ──────────────────────────────────────────────── */}
      <div className="flex gap-2">
        {phase !== 'done' ? (
          <Button
            onClick={handleGenerate}
            loading={isRunning}
            disabled={!canStart || !ayahs.length}
            className="flex-1"
          >
            {isRunning ? `${PHASE_LABEL[phase]} ${progress}%` : 'Generate Video'}
          </Button>
        ) : (
          <>
            <Button onClick={handleDownload} className="flex-1">
              Download {mimeType?.includes('mp4') ? 'MP4' : 'WebM'}
            </Button>
            <Button variant="secondary" onClick={reset} className="shrink-0">
              New
            </Button>
          </>
        )}
      </div>

      {/* Format note */}
      {phase === 'done' && (
        <p className="text-center text-[10px] text-slate-600">
          {mimeType?.includes('mp4')
            ? 'H.264 MP4 — ready to upload to YouTube'
            : 'WebM format — compatible with YouTube, Chrome, Firefox'}
        </p>
      )}
    </Card>
  )
}

// ─── Spinner ──────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <svg
      className="animate-spin text-brand-400"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12" cy="12" r="10"
        stroke="currentColor"
        strokeWidth="3"
        strokeOpacity="0.2"
      />
      <path
        d="M12 2 A10 10 0 0 1 22 12"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}
