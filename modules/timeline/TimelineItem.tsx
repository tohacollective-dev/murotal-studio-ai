import type { TimelineSegment } from '@/types'
import { msToTimecode } from '@/utils/formatTime'
import Badge from '@/components/ui/Badge'
import { cn } from '@/utils/cn'

interface TimelineItemProps {
  segment:   TimelineSegment
  active?:   boolean
  onClick?:  (segment: TimelineSegment) => void
}

export default function TimelineItem({ segment, active, onClick }: TimelineItemProps) {
  const confidence = Math.round(segment.confidence * 100)

  return (
    <div
      onClick={() => onClick?.(segment)}
      className={cn(
        'flex cursor-pointer items-center gap-4 rounded-lg border px-4 py-3 text-sm transition-colors',
        active
          ? 'border-brand-500 bg-brand-600/10 text-white'
          : 'border-surface-border bg-surface-card text-slate-300 hover:border-surface-muted',
      )}
    >
      {/* Ayah reference */}
      <span className="w-20 shrink-0 font-mono text-xs text-slate-500">
        {segment.ayah.surah}:{segment.ayah.ayah}
      </span>

      {/* Arabic preview */}
      <span className="flex-1 truncate text-right font-arabic text-base leading-loose">
        {segment.ayah.arabic}
      </span>

      {/* Timestamps */}
      <span className="shrink-0 font-mono text-xs text-slate-500">
        {msToTimecode(segment.startMs)} → {msToTimecode(segment.endMs)}
      </span>

      {/* Confidence */}
      <Badge
        label={`${confidence}%`}
        variant={confidence >= 90 ? 'success' : confidence >= 70 ? 'warning' : 'error'}
      />
    </div>
  )
}
