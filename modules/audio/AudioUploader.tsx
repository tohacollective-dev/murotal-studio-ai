'use client'

import { useCallback, useRef, useState } from 'react'
import { cn } from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AudioFileInfo {
  file:       File
  name:       string
  sizeLabel:  string
  durationMs: number
  durationLabel: string
  objectUrl:  string
}

export interface AudioUploaderProps {
  onUploadComplete?: (info: AudioFileInfo) => void
  onError?:          (message: string)    => void
  className?:        string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ACCEPTED_TYPES   = ['audio/mpeg', 'audio/wav', 'audio/wave', 'audio/x-wav']
const ACCEPTED_EXT_RE  = /\.(mp3|wav)$/i
const MAX_SIZE_BYTES   = 200 * 1024 * 1024 // 200 MB

function formatBytes(bytes: number): string {
  if (bytes < 1024)          return `${bytes} B`
  if (bytes < 1024 * 1024)   return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url   = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(audio.duration * 1000)
    }
    audio.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read audio metadata.'))
    }
    audio.src = url
  })
}

/** Simulates a chunked upload with realistic easing — replace with real XHR later. */
function mockUpload(onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let pct = 0
    const tick = () => {
      // Fast at the start, slows near end
      const step = pct < 70 ? Math.random() * 8 + 4 : Math.random() * 2 + 0.5
      pct = Math.min(pct + step, 99)
      onProgress(Math.round(pct))
      if (pct < 99) {
        setTimeout(tick, 120 + Math.random() * 100)
      } else {
        setTimeout(() => { onProgress(100); resolve() }, 400)
      }
    }
    setTimeout(tick, 200)
  })
}

function validateFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXT_RE.test(file.name)) {
    return 'Only MP3 and WAV files are supported.'
  }
  if (file.size > MAX_SIZE_BYTES) {
    return `File exceeds the 200 MB limit (${formatBytes(file.size)}).`
  }
  return null
}

// ─── State machine ────────────────────────────────────────────────────────────

type UploadState =
  | { phase: 'idle' }
  | { phase: 'dragging' }
  | { phase: 'reading' }
  | { phase: 'uploading'; progress: number; info: AudioFileInfo }
  | { phase: 'done';      info: AudioFileInfo }
  | { phase: 'error';     message: string }

// ─── Component ────────────────────────────────────────────────────────────────

export default function AudioUploader({
  onUploadComplete,
  onError,
  className,
}: AudioUploaderProps) {
  const inputRef               = useRef<HTMLInputElement>(null)
  const [state, setState]      = useState<UploadState>({ phase: 'idle' })

  // ── Core file processing ──────────────────────────────────────────────────
  const processFile = useCallback(async (file: File) => {
    const validationError = validateFile(file)
    if (validationError) {
      setState({ phase: 'error', message: validationError })
      onError?.(validationError)
      return
    }

    setState({ phase: 'reading' })

    let durationMs: number
    try {
      durationMs = await readAudioDuration(file)
    } catch {
      const msg = 'Could not read audio file. It may be corrupted.'
      setState({ phase: 'error', message: msg })
      onError?.(msg)
      return
    }

    const info: AudioFileInfo = {
      file,
      name:          file.name,
      sizeLabel:     formatBytes(file.size),
      durationMs,
      durationLabel: formatDuration(durationMs),
      objectUrl:     URL.createObjectURL(file),
    }

    setState({ phase: 'uploading', progress: 0, info })

    await mockUpload((progress) => {
      setState({ phase: 'uploading', progress, info })
    })

    setState({ phase: 'done', info })
    onUploadComplete?.(info)
  }, [onUploadComplete, onError])

  // ── Drag events ───────────────────────────────────────────────────────────
  const onDragOver  = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    if (state.phase === 'idle' || state.phase === 'error') {
      setState({ phase: 'dragging' })
    }
  }, [state.phase])

  const onDragLeave = useCallback((e: React.DragEvent) => {
    // Only reset if leaving the zone entirely (not a child element)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setState((s) => s.phase === 'dragging' ? { phase: 'idle' } : s)
    }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
    else setState({ phase: 'idle' })
  }, [processFile])

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
    e.target.value = ''
  }, [processFile])

  function reset() {
    if (state.phase === 'done') URL.revokeObjectURL(state.info.objectUrl)
    setState({ phase: 'idle' })
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className={cn('w-full', className)}>
      <input
        ref={inputRef}
        type="file"
        accept=".mp3,.wav,audio/mpeg,audio/wav"
        className="hidden"
        onChange={onInputChange}
      />

      {/* ── IDLE / DRAGGING ── */}
      {(state.phase === 'idle' || state.phase === 'dragging') && (
        <DropZone
          dragging={state.phase === 'dragging'}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
        />
      )}

      {/* ── READING ── */}
      {state.phase === 'reading' && (
        <StatusShell icon="⏳" title="Reading file…" subtitle="Extracting audio metadata" />
      )}

      {/* ── UPLOADING ── */}
      {state.phase === 'uploading' && (
        <UploadingCard info={state.info} progress={state.progress} />
      )}

      {/* ── DONE ── */}
      {state.phase === 'done' && (
        <DoneCard info={state.info} onReset={reset} />
      )}

      {/* ── ERROR ── */}
      {state.phase === 'error' && (
        <ErrorCard message={state.message} onRetry={reset} />
      )}
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function DropZone({
  dragging, onDragOver, onDragLeave, onDrop, onClick,
}: {
  dragging:    boolean
  onDragOver:  React.DragEventHandler
  onDragLeave: React.DragEventHandler
  onDrop:      React.DragEventHandler
  onClick:     () => void
}) {
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      aria-label="Upload audio file"
      className={cn(
        'group relative flex cursor-pointer flex-col items-center justify-center gap-5',
        'rounded-2xl border-2 border-dashed px-8 py-14 text-center',
        'transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        dragging
          ? 'scale-[1.01] border-brand-400 bg-brand-500/10 shadow-[0_0_40px_-8px_rgba(14,165,233,0.25)]'
          : 'border-surface-border bg-surface-card hover:border-slate-500 hover:bg-slate-800/60',
      )}
    >
      {/* Icon ring */}
      <div className={cn(
        'flex h-16 w-16 items-center justify-center rounded-full border-2 transition-all duration-200',
        dragging
          ? 'border-brand-400 bg-brand-500/20 text-brand-300'
          : 'border-surface-border bg-surface text-slate-500 group-hover:border-slate-500 group-hover:text-slate-300',
      )}>
        <WaveformIcon className="h-7 w-7" active={dragging} />
      </div>

      {/* Text */}
      <div className="flex flex-col gap-1">
        <p className={cn(
          'text-sm font-semibold transition-colors',
          dragging ? 'text-brand-300' : 'text-slate-200',
        )}>
          {dragging ? 'Release to upload' : 'Drop your audio file here'}
        </p>
        <p className="text-xs text-slate-500">
          or <span className="text-brand-400 underline-offset-2 hover:underline">browse files</span>
        </p>
      </div>

      {/* Accepted formats pill */}
      <div className="flex items-center gap-2">
        {['MP3', 'WAV'].map((fmt) => (
          <span
            key={fmt}
            className="rounded-full border border-surface-border bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500"
          >
            {fmt}
          </span>
        ))}
        <span className="text-[10px] text-slate-600">· max 200 MB</span>
      </div>
    </div>
  )
}

function UploadingCard({ info, progress }: { info: AudioFileInfo; progress: number }) {
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-surface-border bg-surface-card px-6 py-5">
      <FileMetaRow info={info} />

      {/* Progress bar */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Uploading…</span>
          <span className="tabular-nums">{progress}%</span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-border">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Animated wave bars */}
      <div className="flex items-center justify-center gap-0.5">
        {Array.from({ length: 24 }).map((_, i) => (
          <div
            key={i}
            className="w-0.5 rounded-full bg-brand-500/60"
            style={{
              height:           `${4 + Math.sin(i * 0.8) * 8 + Math.random() * 6}px`,
              animationDelay:   `${i * 40}ms`,
              animationName:    'pulse',
              animationDuration:'1s',
              animationIterationCount: 'infinite',
            }}
          />
        ))}
      </div>
    </div>
  )
}

function DoneCard({ info, onReset }: { info: AudioFileInfo; onReset: () => void }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-emerald-800/60 bg-surface-card px-6 py-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] text-emerald-400">
            ✓
          </span>
          <span className="text-xs font-semibold text-emerald-400">Upload complete</span>
        </div>
        <button
          onClick={onReset}
          className="rounded px-2 py-1 text-[11px] text-slate-500 transition-colors hover:bg-surface-border hover:text-slate-300"
        >
          Replace
        </button>
      </div>

      <FileMetaRow info={info} />

      {/* Duration + size pills */}
      <div className="flex gap-2">
        <StatPill icon="⏱" label={info.durationLabel} />
        <StatPill icon="📦" label={info.sizeLabel} />
      </div>
    </div>
  )
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-red-800/60 bg-surface-card px-6 py-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-500/20 text-[11px] text-red-400">
          !
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-xs font-semibold text-red-400">Upload failed</p>
          <p className="text-xs text-slate-500">{message}</p>
        </div>
      </div>
      <button
        onClick={onRetry}
        className="w-full rounded-lg border border-surface-border py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-surface-border"
      >
        Try again
      </button>
    </div>
  )
}

function StatusShell({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-surface-border bg-surface-card px-8 py-14">
      <span className="animate-pulse text-3xl">{icon}</span>
      <p className="text-sm font-medium text-slate-300">{title}</p>
      <p className="text-xs text-slate-500">{subtitle}</p>
    </div>
  )
}

function FileMetaRow({ info }: { info: AudioFileInfo }) {
  const ext = info.name.split('.').pop()?.toUpperCase() ?? 'AUDIO'
  // Truncate long names nicely
  const displayName = info.name.length > 36
    ? info.name.slice(0, 16) + '…' + info.name.slice(-16)
    : info.name

  return (
    <div className="flex items-center gap-3">
      {/* Format badge */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600/20 text-[10px] font-bold text-brand-400">
        {ext}
      </div>
      {/* Name */}
      <div className="flex flex-col gap-0.5 overflow-hidden">
        <p className="truncate text-sm font-medium text-slate-200" title={info.name}>
          {displayName}
        </p>
        <p className="text-xs text-slate-500">{info.sizeLabel}</p>
      </div>
    </div>
  )
}

function StatPill({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-surface-border bg-surface px-3 py-1">
      <span className="text-xs">{icon}</span>
      <span className="text-xs font-medium text-slate-300">{label}</span>
    </div>
  )
}

// ─── Waveform SVG icon ────────────────────────────────────────────────────────

function WaveformIcon({ className, active }: { className?: string; active?: boolean }) {
  const bars = [3, 7, 12, 9, 5, 11, 7, 4, 10, 6]
  return (
    <svg viewBox="0 0 40 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {bars.map((h, i) => (
        <rect
          key={i}
          x={i * 4 + 0.5}
          y={(24 - h) / 2}
          width={2.5}
          height={h}
          rx={1.25}
          className={cn(
            'transition-colors',
            active ? 'fill-brand-400' : 'fill-current',
          )}
        />
      ))}
    </svg>
  )
}
