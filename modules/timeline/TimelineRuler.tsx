import { useMemo } from 'react'
import { secondsToDisplay } from '@/utils/formatTime'

interface TimelineRulerProps {
  duration:        number   // seconds
  pixelsPerSecond: number
  currentTime:     number   // seconds — highlights playhead position
}

/** Choose a tick interval (seconds) that keeps labels readable at the current zoom. */
function tickInterval(pps: number): { major: number; minor: number } {
  if (pps >= 120) return { major: 1,   minor: 0.5  }
  if (pps >= 60)  return { major: 2,   minor: 1    }
  if (pps >= 30)  return { major: 5,   minor: 1    }
  if (pps >= 15)  return { major: 10,  minor: 2    }
  return              { major: 30,  minor: 5    }
}

export default function TimelineRuler({
  duration,
  pixelsPerSecond,
  currentTime,
}: TimelineRulerProps) {
  const { major, minor } = tickInterval(pixelsPerSecond)
  const totalWidth = Math.ceil(duration * pixelsPerSecond)

  const ticks = useMemo(() => {
    const out: Array<{ time: number; isMajor: boolean }> = []
    // Use minor as the smallest step; mark major ticks separately
    let t = 0
    while (t <= duration + 0.001) {
      const rounded = Math.round(t * 100) / 100
      const isMajor = Math.round(rounded % major * 100) < 1
      out.push({ time: rounded, isMajor })
      t += minor
    }
    return out
  }, [duration, major, minor])

  return (
    <div
      className="relative flex-shrink-0 select-none border-b border-surface-border bg-surface"
      style={{ width: totalWidth, height: 28 }}
    >
      {ticks.map(({ time, isMajor }) => {
        const x = time * pixelsPerSecond
        return (
          <div
            key={time}
            className="absolute top-0 flex flex-col items-center"
            style={{ left: x, transform: 'translateX(-50%)' }}
          >
            {/* Tick line */}
            <div
              className={isMajor ? 'bg-slate-500' : 'bg-slate-700'}
              style={{ width: 1, height: isMajor ? 10 : 5, marginTop: 0 }}
            />
            {/* Label — only on major ticks */}
            {isMajor && (
              <span className="mt-0.5 text-[9px] font-medium leading-none text-slate-500 tabular-nums whitespace-nowrap">
                {secondsToDisplay(time)}
              </span>
            )}
          </div>
        )
      })}

      {/* Playhead tick on ruler */}
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-brand-400/80"
        style={{ left: currentTime * pixelsPerSecond }}
      />
    </div>
  )
}
