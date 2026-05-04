'use client'

import { forwardRef, useCallback, useImperativeHandle } from 'react'
import { useWaveSurfer } from './useWaveSurfer'
import type { WaveSurferOptions } from './useWaveSurfer'
import { secondsToDisplay } from '@/utils/formatTime'
import { cn } from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AudioWavePlayerProps {
  /** Object URL or remote URL of the audio file */
  src:             string
  /** File name shown in the header */
  fileName?:       string
  /** Called on every time update (ms) — use to sync timeline */
  onTimeUpdate?:   (ms: number) => void
  /** WaveSurfer visual overrides */
  waveOptions?:    WaveSurferOptions
  className?:      string
}

/** Methods exposed via ref — use to seek from outside (e.g. ayah click) */
export interface AudioWavePlayerRef {
  /** Seek playhead to given time in seconds */
  seekTo: (seconds: number) => void
}

// ─── Component ────────────────────────────────────────────────────────────────

const AudioWavePlayer = forwardRef<AudioWavePlayerRef, AudioWavePlayerProps>(
function AudioWavePlayer({
  src,
  fileName,
  onTimeUpdate,
  waveOptions,
  className,
}, ref) {
  const {
    waveRef,
    isReady,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    seekTo,
  } = useWaveSurfer(src, waveOptions, onTimeUpdate)

  // Expose seekTo so parent can seek on ayah / segment click
  useImperativeHandle(ref, () => ({ seekTo }), [seekTo])

  // Seek-bar interaction (range input stays in sync with WaveSurfer)
  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => seekTo(Number(e.target.value)),
    [seekTo],
  )

  const progress = duration > 0 ? currentTime / duration : 0

  return (
    <div className={cn('flex flex-col gap-0 rounded-2xl border border-surface-border bg-surface-card overflow-hidden', className)}>

      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Format badge */}
          <span className="shrink-0 rounded-md bg-brand-600/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-brand-400">
            {fileName?.split('.').pop()?.toUpperCase() ?? 'AUDIO'}
          </span>
          {/* File name */}
          {fileName && (
            <span className="truncate text-xs font-medium text-slate-400" title={fileName}>
              {fileName}
            </span>
          )}
        </div>

        {/* Ready indicator */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={cn(
            'h-1.5 w-1.5 rounded-full transition-colors duration-500',
            isReady ? 'bg-emerald-400' : 'bg-slate-600 animate-pulse',
          )} />
          <span className="text-[10px] text-slate-500">
            {isReady ? 'Ready' : 'Loading…'}
          </span>
        </div>
      </div>

      {/* ── Waveform ─────────────────────────────────────────────────────── */}
      <div className="relative px-4 pt-4 pb-2">
        {/* WaveSurfer mounts here */}
        <div
          ref={waveRef}
          className={cn(
            'w-full transition-opacity duration-500',
            isReady ? 'opacity-100' : 'opacity-30',
          )}
        />

        {/* Skeleton bars shown while loading */}
        {!isReady && (
          <div
            className="pointer-events-none absolute inset-x-4 top-4 flex items-center gap-[3px]"
            style={{ height: 72 }}
            aria-hidden
          >
            {Array.from({ length: 60 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-surface-border"
                style={{
                  height:    `${20 + Math.abs(Math.sin(i * 0.45)) * 55}%`,
                  opacity:   0.4 + Math.abs(Math.sin(i * 0.9)) * 0.6,
                  animationName: 'pulse',
                  animationDuration: `${1.2 + (i % 5) * 0.15}s`,
                  animationIterationCount: 'infinite',
                  animationTimingFunction: 'ease-in-out',
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Seek bar ─────────────────────────────────────────────────────── */}
      <div className="px-4">
        <div className="relative h-1 w-full">
          {/* Track */}
          <div className="absolute inset-0 rounded-full bg-surface-border" />
          {/* Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-brand-500 transition-all duration-75"
            style={{ width: `${progress * 100}%` }}
          />
          {/* Input — invisible, covers the track for interaction */}
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.01}
            value={currentTime}
            onChange={handleSeek}
            disabled={!isReady}
            aria-label="Seek"
            className={cn(
              'absolute inset-0 h-full w-full cursor-pointer opacity-0',
              !isReady && 'cursor-not-allowed',
            )}
          />
          {/* Thumb dot */}
          <div
            className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-400 bg-surface-card shadow-md transition-all duration-75"
            style={{ left: `${progress * 100}%` }}
          />
        </div>
      </div>

      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 px-4 py-4">

        {/* Play / Pause */}
        <button
          onClick={togglePlay}
          disabled={!isReady}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
            'transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            isReady
              ? 'bg-brand-600 text-white hover:bg-brand-500 active:scale-95 shadow-[0_0_16px_-4px_rgba(14,165,233,0.5)]'
              : 'bg-surface-border text-slate-600 cursor-not-allowed',
          )}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>

        {/* Time display */}
        <div className="flex items-baseline gap-1 font-mono">
          <span className="text-sm font-semibold text-white tabular-nums">
            {secondsToDisplay(currentTime)}
          </span>
          <span className="text-xs text-slate-600">/</span>
          <span className="text-xs text-slate-500 tabular-nums">
            {secondsToDisplay(duration)}
          </span>
        </div>

        {/* Mini level meter — purely decorative, animated while playing */}
        <div className="ml-auto flex items-center gap-[3px]">
          {[0.4, 0.7, 1, 0.6, 0.85, 0.5, 0.9].map((scale, i) => (
            <div
              key={i}
              className={cn(
                'w-0.5 rounded-full bg-brand-500 transition-all',
                isPlaying ? 'opacity-100' : 'opacity-20',
              )}
              style={{
                height:    `${8 + scale * 14}px`,
                animationName:            isPlaying ? 'pulse' : undefined,
                animationDuration:        `${0.6 + i * 0.08}s`,
                animationIterationCount:  'infinite',
                animationTimingFunction:  'ease-in-out',
                animationDirection:       i % 2 ? 'alternate' : 'alternate-reverse',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
})

export default AudioWavePlayer

// ─── Icon primitives ──────────────────────────────────────────────────────────

function PlayIcon() {
  return (
    <svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor" aria-hidden>
      <path d="M1.5 0.927C1.5 0.127 2.393 -0.337 3.047 0.12L13.403 7.193C13.99 7.608 13.99 8.392 13.403 8.807L3.047 15.88C2.393 16.337 1.5 15.873 1.5 15.073V0.927Z" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor" aria-hidden>
      <rect x="0.5" y="0" width="4" height="16" rx="1.5" />
      <rect x="9"   y="0" width="4" height="16" rx="1.5" />
    </svg>
  )
}
