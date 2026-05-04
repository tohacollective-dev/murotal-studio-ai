'use client'

import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
} from 'react'
import { useWaveSurfer } from '@/modules/audio/useWaveSurfer'
import { useTimelineEditor }    from './useTimelineEditor'
import type { TimelineMarker }  from './useTimelineEditor'
import TimelineRuler            from './TimelineRuler'
import TimelineMarkerBlock      from './TimelineMarkerBlock'
import { secondsToDisplay }     from '@/utils/formatTime'
import { cn }                   from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TimelineEditorProps {
  /** Audio source URL */
  src:              string
  /** Total audio duration in seconds (used before WaveSurfer loads) */
  durationHint?:    number
  /** Seed markers — e.g. [{ id: 1, start: 0, end: 5 }] */
  initialMarkers?:  TimelineMarker[]
  /** Called whenever markers change */
  onChange?:        (markers: TimelineMarker[]) => void
  /** Emits current playback time in ms */
  onTimeUpdate?:    (ms: number) => void
  className?:       string
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_PPS      = 80    // pixels per second (default zoom)
const MIN_PPS          = 20
const MAX_PPS          = 240
const ZOOM_STEP        = 20
const WAVEFORM_HEIGHT  = 72    // px
const SEGMENT_H        = 64    // px — track height
const PLAYHEAD_W       = 2     // px

// ─── Component ────────────────────────────────────────────────────────────────

export default function TimelineEditor({
  src,
  durationHint     = 0,
  initialMarkers   = [],
  onChange,
  onTimeUpdate,
  className,
}: TimelineEditorProps) {
  // ── State ───────────────────────────────────────────────────────────────────
  const [pps,         setPps]         = useState(DEFAULT_PPS)
  const [currentTime, setCurrentTime] = useState(0)

  // ── Refs ────────────────────────────────────────────────────────────────────
  const scrollRef    = useRef<HTMLDivElement>(null)   // the horizontal scroller
  const waveRef      = useRef<HTMLDivElement>(null)   // WaveSurfer mount target
  const wsRef        = useRef<import('wavesurfer.js').default | null>(null)
  const isDraggingPH = useRef(false)

  // ── WaveSurfer ──────────────────────────────────────────────────────────────
  const {
    isReady,
    isPlaying,
    duration: wsDuration,
    togglePlay,
    seekTo,
    waveRef: wsContainerRef,
  } = useWaveSurfer(
    src,
    {
      waveColor:     '#1e3a5f',
      progressColor: '#0369a1',
      cursorColor:   'transparent',
      barWidth:      2,
      barGap:        1,
      barRadius:     2,
      height:        WAVEFORM_HEIGHT,
      normalize:     true,
    },
    (ms) => {
      setCurrentTime(ms / 1000)
      onTimeUpdate?.(ms)
    },
  )

  const duration = wsDuration || durationHint
  const totalWidth = Math.max(600, Math.ceil(duration * pps))

  // ── Markers ─────────────────────────────────────────────────────────────────
  const { markers, selectedId, addMarker, updateMarker, removeMarker, selectMarker, setMarkers } =
    useTimelineEditor(initialMarkers)

  // Emit changes upward
  useEffect(() => { onChange?.(markers) }, [markers, onChange])

  // ── Zoom controls ────────────────────────────────────────────────────────────
  function zoomIn()  { setPps((p) => Math.min(p + ZOOM_STEP, MAX_PPS)) }
  function zoomOut() { setPps((p) => Math.max(p - ZOOM_STEP, MIN_PPS)) }

  // Keep playhead in view when it moves
  useEffect(() => {
    const el = scrollRef.current
    if (!el || isDraggingPH.current) return
    const playX = currentTime * pps
    const { scrollLeft, clientWidth } = el
    if (playX < scrollLeft + 16 || playX > scrollLeft + clientWidth - 16) {
      el.scrollTo({ left: playX - clientWidth / 3, behavior: 'smooth' })
    }
  }, [currentTime, pps])

  // ── Playhead drag ───────────────────────────────────────────────────────────
  function startPlayheadDrag(e: React.PointerEvent) {
    e.preventDefault()
    e.stopPropagation()
    isDraggingPH.current = true
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onPlayheadMove(e: React.PointerEvent) {
    if (!isDraggingPH.current) return
    const rect = scrollRef.current!.getBoundingClientRect()
    const scrollLeft = scrollRef.current!.scrollLeft
    const x    = e.clientX - rect.left + scrollLeft
    const time = Math.max(0, Math.min(x / pps, duration))
    setCurrentTime(time)
    seekTo(time)
  }

  function onPlayheadUp(e: React.PointerEvent) {
    ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
    isDraggingPH.current = false
  }

  // ── Click on empty track → add marker ───────────────────────────────────────
  function handleTrackClick(e: React.MouseEvent) {
    // Don't fire if click was on a marker block
    if ((e.target as HTMLElement).closest('[data-marker]')) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const scrollLeft = scrollRef.current?.scrollLeft ?? 0
    const x = e.clientX - rect.left + scrollLeft
    const start = Math.max(0, Math.min(x / pps, duration - 2))
    const end   = Math.min(start + 2, duration)
    addMarker(start, end)
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  const playheadX = currentTime * pps

  return (
    <div className={cn('flex flex-col rounded-2xl border border-surface-border bg-surface-card overflow-hidden', className)}>

      {/* ── Header bar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 border-b border-surface-border px-4 py-2.5">

        {/* Zoom controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={zoomOut}
            disabled={pps <= MIN_PPS}
            className="flex h-7 w-7 items-center justify-center rounded-md text-sm text-slate-400 transition-colors hover:bg-surface-border hover:text-white disabled:opacity-30"
            aria-label="Zoom out"
          >−</button>
          <span className="w-16 text-center text-[10px] font-medium tabular-nums text-slate-500">
            {pps}px/s
          </span>
          <button
            onClick={zoomIn}
            disabled={pps >= MAX_PPS}
            className="flex h-7 w-7 items-center justify-center rounded-md text-sm text-slate-400 transition-colors hover:bg-surface-border hover:text-white disabled:opacity-30"
            aria-label="Zoom in"
          >+</button>
        </div>

        {/* Play / Pause */}
        <button
          onClick={togglePlay}
          disabled={!isReady}
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full text-xs',
            'transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            isReady
              ? 'bg-brand-600 text-white hover:bg-brand-500 shadow-[0_0_12px_-4px_rgba(14,165,233,0.6)]'
              : 'bg-surface-border text-slate-600 cursor-not-allowed',
          )}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>

        {/* Time + duration */}
        <span className="font-mono text-xs tabular-nums text-slate-400">
          <span className="text-white">{secondsToDisplay(currentTime)}</span>
          <span className="text-slate-600"> / </span>
          {secondsToDisplay(duration)}
        </span>

        {/* Marker count */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-600">
            {markers.length} marker{markers.length !== 1 ? 's' : ''}
          </span>
          {selectedId !== null && (
            <button
              onClick={() => removeMarker(selectedId)}
              className="rounded px-2 py-0.5 text-[10px] text-red-400 transition-colors hover:bg-red-900/30"
            >
              Delete
            </button>
          )}
        </div>

        {/* Ready indicator */}
        <div className="flex items-center gap-1.5">
          <span className={cn(
            'h-1.5 w-1.5 rounded-full transition-colors',
            isReady ? 'bg-emerald-400' : 'bg-slate-600 animate-pulse',
          )} />
          <span className="text-[10px] text-slate-500">{isReady ? 'Ready' : 'Loading'}</span>
        </div>
      </div>

      {/* ── Scrollable track area ───────────────────────────────────────────── */}
      <div
        ref={scrollRef}
        onPointerMove={onPlayheadMove}
        onPointerUp={onPlayheadUp}
        className="overflow-x-auto overflow-y-hidden"
        style={{ cursor: isDraggingPH.current ? 'col-resize' : 'default' }}
      >
        {/* Inner canvas — totalWidth wide */}
        <div className="relative" style={{ width: totalWidth }}>

          {/* Ruler */}
          <TimelineRuler
            duration={duration}
            pixelsPerSecond={pps}
            currentTime={currentTime}
          />

          {/* Waveform track */}
          <div
            className="relative border-b border-surface-border bg-surface"
            style={{ height: WAVEFORM_HEIGHT }}
          >
            {/* WaveSurfer mounts into wsContainerRef */}
            <div
              ref={wsContainerRef}
              className={cn('w-full h-full transition-opacity duration-500', isReady ? 'opacity-100' : 'opacity-20')}
            />

            {/* Skeleton while loading */}
            {!isReady && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center gap-px px-2"
                aria-hidden
              >
                {Array.from({ length: 80 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-full bg-slate-700/60"
                    style={{ height: `${20 + Math.abs(Math.sin(i * 0.5)) * 70}%` }}
                  />
                ))}
              </div>
            )}

            {/* Waveform playhead overlay */}
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-brand-400/60"
              style={{ left: playheadX }}
            />
          </div>

          {/* Segment track */}
          <div
            className="relative cursor-crosshair select-none bg-surface/60"
            style={{ height: SEGMENT_H }}
            onClick={handleTrackClick}
          >
            {/* Subtle row lines */}
            <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-surface-border/50" />

            {/* Marker blocks */}
            {markers.map((marker) => (
              <div key={marker.id} data-marker="true" className="contents">
                <TimelineMarkerBlock
                  marker={marker}
                  pixelsPerSecond={pps}
                  totalDuration={duration}
                  isActive={marker.id === selectedId}
                  onUpdate={updateMarker}
                  onSelect={selectMarker}
                  onDelete={removeMarker}
                />
              </div>
            ))}

            {/* Playhead */}
            <div
              onPointerDown={startPlayheadDrag}
              className="absolute inset-y-0 z-30 cursor-col-resize"
              style={{ left: playheadX - PLAYHEAD_W / 2, width: PLAYHEAD_W + 10, paddingInline: 5 }}
              aria-label="Playhead"
            >
              {/* Visible line */}
              <div
                className="mx-auto h-full w-px bg-brand-400 shadow-[0_0_6px_rgba(56,189,248,0.6)]"
              />
              {/* Handle knob */}
              <div className="absolute -top-1 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-brand-400 bg-surface-card shadow-md" />
            </div>
          </div>

          {/* Empty-state hint in segment track */}
          {markers.length === 0 && isReady && (
            <div className="pointer-events-none absolute inset-0 mt-[28px] flex items-center justify-center"
              style={{ top: WAVEFORM_HEIGHT + 28 }}>
              <p className="text-xs text-slate-600">Click on the track to add a marker</p>
            </div>
          )}

        </div>
      </div>

      {/* ── Marker list ─────────────────────────────────────────────────────── */}
      {markers.length > 0 && (
        <div className="border-t border-surface-border">
          <div className="max-h-36 overflow-y-auto divide-y divide-surface-border">
            {markers.map((m) => (
              <MarkerRow
                key={m.id}
                marker={m}
                isActive={m.id === selectedId}
                onSelect={() => {
                  selectMarker(m.id)
                  seekTo(m.start)
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Marker list row ─────────────────────────────────────────────────────────

function MarkerRow({
  marker, isActive, onSelect,
}: {
  marker:   TimelineMarker
  isActive: boolean
  onSelect: () => void
}) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-4 px-4 py-2 text-left text-xs transition-colors',
        isActive
          ? 'bg-brand-600/10 text-white'
          : 'text-slate-400 hover:bg-surface-border/50 hover:text-slate-200',
      )}
    >
      <span className={cn(
        'flex h-5 w-12 shrink-0 items-center justify-center rounded font-bold text-[10px]',
        isActive ? 'bg-brand-600/30 text-brand-300' : 'bg-surface-border text-slate-500',
      )}>
        #{marker.id}
      </span>
      <span className="flex-1 truncate font-medium">
        {marker.label ?? `Ayah ${marker.id}`}
      </span>
      <span className="shrink-0 font-mono tabular-nums text-slate-500">
        {secondsToDisplay(marker.start)} → {secondsToDisplay(marker.end)}
      </span>
      <span className="shrink-0 text-slate-600">
        {(marker.end - marker.start).toFixed(1)}s
      </span>
    </button>
  )
}
