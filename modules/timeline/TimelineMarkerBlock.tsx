'use client'

import { useRef } from 'react'
import type { TimelineMarker, MarkerPatch } from './useTimelineEditor'
import { msToTimecode } from '@/utils/formatTime'
import { cn } from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

type DragMode = 'move' | 'resize-start' | 'resize-end'

interface DragState {
  mode:          DragMode
  startX:        number
  originalStart: number
  originalEnd:   number
}

interface TimelineMarkerBlockProps {
  marker:          TimelineMarker
  pixelsPerSecond: number
  totalDuration:   number
  isActive:        boolean
  onUpdate:        (id: number, patch: MarkerPatch, duration: number) => void
  onSelect:        (id: number) => void
  onDelete:        (id: number) => void
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const HANDLE_W    = 8    // px — resize handle width
const MIN_WIDTH   = 12   // px — prevent block from disappearing
const SNAP_STEP   = 0.5  // seconds

function snap(v: number): number {
  return Math.round(v / SNAP_STEP) * SNAP_STEP
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function TimelineMarkerBlock({
  marker,
  pixelsPerSecond,
  totalDuration,
  isActive,
  onUpdate,
  onSelect,
  onDelete,
}: TimelineMarkerBlockProps) {
  const blockRef = useRef<HTMLDivElement>(null)
  const dragRef  = useRef<DragState | null>(null)

  const left  = marker.start * pixelsPerSecond
  const width = Math.max((marker.end - marker.start) * pixelsPerSecond, MIN_WIDTH)

  // ── Drag start ─────────────────────────────────────────────────────────────
  function startDrag(e: React.PointerEvent, mode: DragMode) {
    e.preventDefault()
    e.stopPropagation()
    onSelect(marker.id)
    blockRef.current?.setPointerCapture(e.pointerId)
    dragRef.current = {
      mode,
      startX:        e.clientX,
      originalStart: marker.start,
      originalEnd:   marker.end,
    }
  }

  // ── Drag move ──────────────────────────────────────────────────────────────
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dt = dx / pixelsPerSecond
    const { mode, originalStart, originalEnd } = dragRef.current
    const segLen = originalEnd - originalStart

    let patch: MarkerPatch

    if (mode === 'move') {
      const newStart = clamp(snap(originalStart + dt), 0, totalDuration - segLen)
      patch = { start: newStart, end: newStart + segLen }

    } else if (mode === 'resize-start') {
      patch = { start: clamp(snap(originalStart + dt), 0, originalEnd - SNAP_STEP) }

    } else {
      patch = { end: clamp(snap(originalEnd + dt), originalStart + SNAP_STEP, totalDuration) }
    }

    onUpdate(marker.id, patch, totalDuration)
  }

  // ── Drag end ───────────────────────────────────────────────────────────────
  function onPointerUp(e: React.PointerEvent) {
    blockRef.current?.releasePointerCapture(e.pointerId)
    dragRef.current = null
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div
      ref={blockRef}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      style={{ left, width }}
      className={cn(
        'absolute top-2 bottom-2 rounded-md group',
        'transition-shadow duration-150',
        isActive
          ? 'shadow-[0_0_0_2px_rgba(14,165,233,0.9),0_0_16px_-4px_rgba(14,165,233,0.4)] z-20'
          : 'shadow-[0_0_0_1px_rgba(51,65,85,0.8)] z-10 hover:shadow-[0_0_0_1px_rgba(14,165,233,0.5)]',
      )}
    >
      {/* Background fill */}
      <div className={cn(
        'absolute inset-0 rounded-md transition-colors',
        isActive
          ? 'bg-brand-600/30 backdrop-blur-[1px]'
          : 'bg-brand-900/40 group-hover:bg-brand-800/40',
      )} />

      {/* ── Left resize handle ── */}
      <div
        onPointerDown={(e) => startDrag(e, 'resize-start')}
        style={{ width: HANDLE_W }}
        className={cn(
          'absolute inset-y-0 left-0 z-10 cursor-ew-resize rounded-l-md flex items-center justify-center',
          'transition-colors',
          isActive ? 'bg-brand-500/60' : 'bg-transparent group-hover:bg-brand-700/40',
        )}
      >
        <span className="h-4 w-px rounded-full bg-brand-400/70" />
        <span className="ml-0.5 h-4 w-px rounded-full bg-brand-400/70" />
      </div>

      {/* ── Body (move handle) ── */}
      <div
        onPointerDown={(e) => startDrag(e, 'move')}
        className="absolute inset-y-0 flex cursor-grab items-center overflow-hidden px-3 active:cursor-grabbing"
        style={{ left: HANDLE_W, right: HANDLE_W }}
      >
        <div className="flex w-full flex-col gap-0.5 min-w-0">
          {/* Marker label */}
          <span className={cn(
            'truncate text-[10px] font-semibold leading-none',
            isActive ? 'text-brand-200' : 'text-slate-400',
          )}>
            {marker.label ?? `Ayah ${marker.id}`}
          </span>
          {/* Time range */}
          {width > 72 && (
            <span className="truncate text-[9px] leading-none text-slate-500 tabular-nums">
              {msToTimecode(marker.start * 1000)} → {msToTimecode(marker.end * 1000)}
            </span>
          )}
        </div>
      </div>

      {/* ── Right resize handle ── */}
      <div
        onPointerDown={(e) => startDrag(e, 'resize-end')}
        style={{ width: HANDLE_W }}
        className={cn(
          'absolute inset-y-0 right-0 z-10 cursor-ew-resize rounded-r-md flex items-center justify-center',
          'transition-colors',
          isActive ? 'bg-brand-500/60' : 'bg-transparent group-hover:bg-brand-700/40',
        )}
      >
        <span className="h-4 w-px rounded-full bg-brand-400/70" />
        <span className="ml-0.5 h-4 w-px rounded-full bg-brand-400/70" />
      </div>

      {/* ── Delete button — appears on hover/active ── */}
      {isActive && (
        <button
          onPointerDown={(e) => { e.stopPropagation(); onDelete(marker.id) }}
          className={cn(
            'absolute -top-2 -right-2 z-30',
            'flex h-4 w-4 items-center justify-center rounded-full',
            'bg-red-600 text-[8px] text-white shadow-md',
            'transition-opacity hover:bg-red-500',
          )}
          aria-label="Delete marker"
        >
          ✕
        </button>
      )}
    </div>
  )
}
