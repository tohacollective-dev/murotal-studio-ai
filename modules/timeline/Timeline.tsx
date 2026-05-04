'use client'

import type { TimelineSegment } from '@/types'
import TimelineItem from './TimelineItem'

interface TimelineProps {
  segments:        TimelineSegment[]
  currentMs?:      number
  onSegmentClick?: (segment: TimelineSegment) => void
}

export default function Timeline({ segments, currentMs = 0, onSegmentClick }: TimelineProps) {
  // Active segment derived from playback position only.
  // Clicking a segment calls onSegmentClick → parent seeks audio → currentMs updates
  // → this re-derives activeId automatically, so no local selected state needed.
  const activeId = segments.find(
    (s) => currentMs >= s.startMs && currentMs < s.endMs,
  )?.id

  function handleClick(segment: TimelineSegment) {
    onSegmentClick?.(segment)
  }

  if (segments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-surface-border py-16 text-center text-sm text-slate-500">
        <span className="text-3xl">⏱</span>
        <p>No segments detected yet.</p>
        <p className="text-xs">Upload and analyse audio to populate the timeline.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      {segments.map((segment) => (
        <TimelineItem
          key={segment.id}
          segment={segment}
          active={segment.id === activeId}
          onClick={handleClick}
        />
      ))}
    </div>
  )
}
