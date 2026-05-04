import { useCallback, useState } from 'react'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TimelineMarker {
  id:     number
  start:  number   // seconds
  end:    number   // seconds
  label?: string
}

export type MarkerPatch = Partial<Pick<TimelineMarker, 'start' | 'end' | 'label'>>

export interface UseTimelineEditorReturn {
  markers:       TimelineMarker[]
  selectedId:    number | null
  addMarker:     (start: number, end: number) => TimelineMarker
  updateMarker:  (id: number, patch: MarkerPatch, totalDuration: number) => void
  removeMarker:  (id: number) => void
  selectMarker:  (id: number | null) => void
  setMarkers:    (markers: TimelineMarker[]) => void
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MIN_DURATION = 0.5   // seconds — minimum segment length
let   nextId       = 1

// ─── Helpers ─────────────────────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

/** Snap to nearest 0.5 s grid */
function snap(v: number): number {
  return Math.round(v * 2) / 2
}

function validatePatch(
  marker: TimelineMarker,
  patch: MarkerPatch,
  totalDuration: number,
): TimelineMarker {
  const start = clamp(
    snap(patch.start ?? marker.start),
    0,
    totalDuration - MIN_DURATION,
  )
  const end = clamp(
    snap(patch.end ?? marker.end),
    start + MIN_DURATION,
    totalDuration,
  )
  return { ...marker, start, end, label: patch.label ?? marker.label }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTimelineEditor(
  initial: TimelineMarker[] = [],
): UseTimelineEditorReturn {
  const [markers,    setMarkers]    = useState<TimelineMarker[]>(initial)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const addMarker = useCallback((start: number, end: number): TimelineMarker => {
    const marker: TimelineMarker = { id: nextId++, start: snap(start), end: snap(end) }
    setMarkers((prev) => [...prev, marker])
    setSelectedId(marker.id)
    return marker
  }, [])

  const updateMarker = useCallback((
    id: number,
    patch: MarkerPatch,
    totalDuration: number,
  ) => {
    setMarkers((prev) =>
      prev.map((m) => m.id === id ? validatePatch(m, patch, totalDuration) : m),
    )
  }, [])

  const removeMarker = useCallback((id: number) => {
    setMarkers((prev) => prev.filter((m) => m.id !== id))
    setSelectedId((prev) => (prev === id ? null : prev))
  }, [])

  const selectMarker = useCallback((id: number | null) => {
    setSelectedId(id)
  }, [])

  return { markers, selectedId, addMarker, updateMarker, removeMarker, selectMarker, setMarkers }
}
