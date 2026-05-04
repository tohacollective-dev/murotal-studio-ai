'use client'

import { useEffect, useRef, useState } from 'react'
import Button from '@/components/ui/Button'
import { secondsToDisplay } from '@/utils/formatTime'

interface AudioPlayerProps {
  src: string
  onTimeUpdate?: (currentMs: number) => void
}

export default function AudioPlayer({ src, onTimeUpdate }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing,  setPlaying]  = useState(false)
  const [current,  setCurrent]  = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const onLoaded = () => setDuration(el.duration)
    const onTime   = () => {
      setCurrent(el.currentTime)
      onTimeUpdate?.(el.currentTime * 1000)
    }
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('timeupdate',     onTime)
    return () => {
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('timeupdate',     onTime)
    }
  }, [onTimeUpdate])

  function togglePlay() {
    const el = audioRef.current
    if (!el) return
    playing ? el.pause() : el.play()
    setPlaying(!playing)
  }

  const progress = duration ? (current / duration) * 100 : 0

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface-card p-4">
      <audio ref={audioRef} src={src} onEnded={() => setPlaying(false)} />

      {/* Progress bar */}
      <div
        className="h-1.5 w-full cursor-pointer rounded-full bg-surface-border"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const ratio = (e.clientX - rect.left) / rect.width
          if (audioRef.current) audioRef.current.currentTime = ratio * duration
        }}
      >
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <Button variant="primary" size="sm" onClick={togglePlay}>
          {playing ? '⏸ Pause' : '▶ Play'}
        </Button>
        <span className="text-xs text-slate-400">
          {secondsToDisplay(current)} / {secondsToDisplay(duration)}
        </span>
      </div>
    </div>
  )
}
