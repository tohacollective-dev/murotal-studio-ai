import { useEffect, useRef, useState, useCallback } from 'react'
import type WaveSurferType from 'wavesurfer.js'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface WaveSurferOptions {
  waveColor?:     string
  progressColor?: string
  cursorColor?:   string
  barWidth?:      number
  barGap?:        number
  barRadius?:     number
  height?:        number
  normalize?:     boolean
}

export interface UseWaveSurferReturn {
  isReady:    boolean
  isPlaying:  boolean
  currentTime: number   // seconds
  duration:    number   // seconds
  togglePlay: () => void
  seekTo:     (seconds: number) => void
  waveRef:    React.RefObject<HTMLDivElement>
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWaveSurfer(
  src: string,
  options: WaveSurferOptions = {},
  onTimeUpdate?: (ms: number) => void,
): UseWaveSurferReturn {
  const waveRef   = useRef<HTMLDivElement>(null)
  const wsRef     = useRef<WaveSurferType | null>(null)

  const [isReady,     setIsReady]     = useState(false)
  const [isPlaying,   setIsPlaying]   = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration,    setDuration]    = useState(0)

  useEffect(() => {
    if (!waveRef.current) return

    let destroyed = false

    // Dynamic import — WaveSurfer is browser-only; keeps SSR safe
    import('wavesurfer.js').then(({ default: WaveSurfer }) => {
      if (destroyed || !waveRef.current) return

      // Destroy any previous instance on src change
      wsRef.current?.destroy()

      const ws = WaveSurfer.create({
        container:     waveRef.current,
        waveColor:     options.waveColor     ?? '#334155',
        progressColor: options.progressColor ?? '#0ea5e9',
        cursorColor:   options.cursorColor   ?? '#7dd3fc',
        barWidth:      options.barWidth      ?? 2,
        barGap:        options.barGap        ?? 1,
        barRadius:     options.barRadius     ?? 3,
        height:        options.height        ?? 72,
        normalize:     options.normalize     ?? true,
        // Hide the default cursor line on the waveform
        cursorWidth: 1,
        // Interactions — let WaveSurfer handle click-to-seek natively
        interact: true,
      })

      wsRef.current = ws

      ws.load(src)

      ws.on('ready', () => {
        if (destroyed) return
        setIsReady(true)
        setDuration(ws.getDuration())
      })

      ws.on('timeupdate', (time: number) => {
        if (destroyed) return
        setCurrentTime(time)
        onTimeUpdate?.(time * 1000)
      })

      ws.on('play',  () => { if (!destroyed) setIsPlaying(true)  })
      ws.on('pause', () => { if (!destroyed) setIsPlaying(false) })
      ws.on('finish',() => { if (!destroyed) setIsPlaying(false) })

      ws.on('error', (err: Error) => {
        if (!destroyed) console.error('[WaveSurfer]', err)
      })
    })

    return () => {
      destroyed = true
      wsRef.current?.destroy()
      wsRef.current = null
      setIsReady(false)
      setIsPlaying(false)
      setCurrentTime(0)
      setDuration(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  const togglePlay = useCallback(() => {
    wsRef.current?.playPause()
  }, [])

  const seekTo = useCallback((seconds: number) => {
    const ws = wsRef.current
    if (!ws || !ws.getDuration()) return
    ws.seekTo(Math.max(0, Math.min(seconds / ws.getDuration(), 1)))
  }, [])

  return { isReady, isPlaying, currentTime, duration, togglePlay, seekTo, waveRef }
}
