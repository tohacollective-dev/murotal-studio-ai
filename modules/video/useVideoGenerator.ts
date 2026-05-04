'use client'

import { useCallback, useRef, useState } from 'react'
import type { AyahData }      from '@/modules/text'
import type { TemplateConfig } from '@/types/template.types'
import type { ExportConfig }   from '@/types'
import { EXPORT_RESOLUTIONS }  from '@/utils/constants'
import { renderFrame }         from './renderFrame'

// ─── Types ────────────────────────────────────────────────────────────────────

export type GeneratorPhase =
  | 'idle'
  | 'loading_fonts'    // wait for document.fonts
  | 'rendering'        // drawing frames
  | 'encoding'         // MediaRecorder capturing canvas
  | 'done'
  | 'error'

export interface GenerateOptions {
  audioUrl:   string | null      // Object URL of the uploaded audio
  ayahs:      AyahData[]
  surahName:  string
  template:   TemplateConfig
  config:     ExportConfig
}

export interface UseVideoGeneratorReturn {
  phase:       GeneratorPhase
  progress:    number             // 0–100
  videoUrl:    string | null      // Object URL of the generated video blob
  mimeType:    string | null      // e.g. 'video/webm; codecs=vp9'
  errorMsg:    string | null
  generate:    (opts: GenerateOptions) => Promise<void>
  reset:       () => void
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Frames per second used for the canvas capture stream */
const CAPTURE_FPS  = 1   // 1 fps is enough for static text frames; fast to encode
const TICK_MS      = 1000 / CAPTURE_FPS

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useVideoGenerator(): UseVideoGeneratorReturn {
  const [phase,    setPhase]    = useState<GeneratorPhase>('idle')
  const [progress, setProgress] = useState(0)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [mimeType, setMimeType] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Keep a ref to the previous Object URL so we can revoke it on reset
  const prevUrlRef = useRef<string | null>(null)

  const reset = useCallback(() => {
    if (prevUrlRef.current) {
      URL.revokeObjectURL(prevUrlRef.current)
      prevUrlRef.current = null
    }
    setPhase('idle')
    setProgress(0)
    setVideoUrl(null)
    setMimeType(null)
    setErrorMsg(null)
  }, [])

  const generate = useCallback(async (opts: GenerateOptions) => {
    const { audioUrl, ayahs, surahName, template, config } = opts
    if (!ayahs.length) return

    // Clean up any previous output
    if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current)
    setVideoUrl(null)
    setMimeType(null)
    setErrorMsg(null)
    setProgress(0)

    try {
      // ── Phase 1: Ensure fonts are loaded ──────────────────────────────────
      setPhase('loading_fonts')
      if (typeof document !== 'undefined') {
        await document.fonts.ready
      }
      setProgress(5)

      // ── Phase 2: Render preview of first frame ────────────────────────────
      setPhase('rendering')

      const { width, height } = EXPORT_RESOLUTIONS[config.resolution]
      const canvas = document.createElement('canvas')
      canvas.width  = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!

      // Draw first frame to check everything works
      renderFrame(ctx, {
        ayah:       ayahs[0],
        surahName,
        totalAyahs: ayahs.length,
        template,
        layers: {
          arabic:      config.includeArabic,
          latin:       config.includeLatin,
          translation: config.includeTranslation,
        },
        width, height,
        progressPct: 0,
      })
      setProgress(15)

      // ── Phase 3: Encode video ─────────────────────────────────────────────
      setPhase('encoding')

      const blob = await encodeVideo({
        canvas, ctx,
        ayahs, surahName, template, config,
        width, height,
        audioUrl,
        onProgress: (pct) => setProgress(15 + Math.round(pct * 0.85)),
      })

      // ── Done ──────────────────────────────────────────────────────────────
      const url  = URL.createObjectURL(blob)
      prevUrlRef.current = url
      setMimeType(blob.type)
      setVideoUrl(url)
      setProgress(100)
      setPhase('done')

    } catch (err) {
      console.error('[VideoGenerator]', err)
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed')
      setPhase('error')
    }
  }, [])

  return { phase, progress, videoUrl, mimeType, errorMsg, generate, reset }
}

// ─── Core encoding ────────────────────────────────────────────────────────────

interface EncodeOpts {
  canvas:      HTMLCanvasElement
  ctx:         CanvasRenderingContext2D
  ayahs:       AyahData[]
  surahName:   string
  template:    TemplateConfig
  config:      ExportConfig
  width:       number
  height:      number
  audioUrl:    string | null
  onProgress:  (pct: number) => void   // 0–1
}

async function encodeVideo(opts: EncodeOpts): Promise<Blob> {
  const {
    canvas, ctx, ayahs, surahName, template, config,
    width, height, audioUrl, onProgress,
  } = opts

  // ── Pick a supported MIME type ────────────────────────────────────────────
  const preferredTypes = [
    'video/mp4;  codecs=avc1',
    'video/webm; codecs=vp9',
    'video/webm; codecs=vp8',
    'video/webm',
  ]
  const mime = preferredTypes.find((m) => MediaRecorder.isTypeSupported(m))
  if (!mime) throw new Error('MediaRecorder: no supported video codec found in this browser.')

  // ── Build canvas media stream ─────────────────────────────────────────────
  const canvasStream = (canvas as HTMLCanvasElement & {
    captureStream?: (fps?: number) => MediaStream
    mozCaptureStream?: (fps?: number) => MediaStream
  }).captureStream?.(CAPTURE_FPS)
    ?? (canvas as HTMLCanvasElement & {
      mozCaptureStream?: (fps?: number) => MediaStream
    }).mozCaptureStream?.(CAPTURE_FPS)

  if (!canvasStream) throw new Error('canvas.captureStream() is not supported in this browser.')

  // ── Optionally mix in audio ───────────────────────────────────────────────
  let audioCtx: AudioContext | null = null
  let audioSource: AudioBufferSourceNode | null = null

  if (audioUrl) {
    try {
      audioCtx   = new AudioContext()
      const buf  = await fetchAudioBuffer(audioUrl, audioCtx)
      const dest = audioCtx.createMediaStreamDestination()
      audioSource = audioCtx.createBufferSource()
      audioSource.buffer = buf
      audioSource.connect(dest)
      dest.stream.getAudioTracks().forEach((t) => canvasStream.addTrack(t))
    } catch (e) {
      // Non-fatal — continue with silent video
      console.warn('[VideoGenerator] Audio mixing failed:', e)
      audioCtx?.close()
      audioCtx = null
    }
  }

  // ── Set up MediaRecorder ──────────────────────────────────────────────────
  const recorder = new MediaRecorder(canvasStream, {
    mimeType:  mime,
    videoBitsPerSecond: 2_500_000,  // 2.5 Mbps — good quality for text
  })

  const chunks: BlobPart[] = []
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data) }

  // ── Calculate total duration from last ayah ───────────────────────────────
  const totalMs   = ayahs[ayahs.length - 1]?.endMs ?? 60_000
  const totalSecs = totalMs / 1000

  // ── Start recording + audio ───────────────────────────────────────────────
  recorder.start(500)   // collect data every 500ms
  audioSource?.start()

  // ── Tick loop: redraw canvas at correct ayah for each tick ────────────────
  await new Promise<void>((resolve) => {
    let elapsedMs = 0

    const tick = () => {
      // Find active ayah for this timestamp
      const ayah = findAyahAt(ayahs, elapsedMs) ?? ayahs[ayahs.length - 1]
      const progressPct = (elapsedMs / totalMs) * 100

      renderFrame(ctx, {
        ayah,
        surahName,
        totalAyahs: ayahs.length,
        template,
        layers: {
          arabic:      config.includeArabic,
          latin:       config.includeLatin,
          translation: config.includeTranslation,
        },
        width, height,
        progressPct,
      })

      onProgress(elapsedMs / totalMs)
      elapsedMs += TICK_MS

      if (elapsedMs <= totalMs) {
        setTimeout(tick, TICK_MS)
      } else {
        // Render final frame at 100%
        renderFrame(ctx, {
          ayah:       ayahs[ayahs.length - 1],
          surahName,
          totalAyahs: ayahs.length,
          template,
          layers: {
            arabic:      config.includeArabic,
            latin:       config.includeLatin,
            translation: config.includeTranslation,
          },
          width, height,
          progressPct: 100,
        })
        resolve()
      }
    }

    setTimeout(tick, TICK_MS)
  })

  // ── Stop recorder + clean up ──────────────────────────────────────────────
  recorder.stop()
  audioSource?.stop()
  audioCtx?.close()

  // Wait for final blob
  return new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime.split(';')[0].trim() })
      if (blob.size < 100) {
        reject(new Error('Generated video is empty. MediaRecorder may not have captured frames.'))
      } else {
        resolve(blob)
      }
    }
    recorder.onerror = (e) => reject(new Error(`MediaRecorder error: ${e.type}`))
  })
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findAyahAt(ayahs: AyahData[], ms: number): AyahData | null {
  for (const a of ayahs) {
    if (ms >= a.startMs && ms < a.endMs) return a
  }
  return null
}

async function fetchAudioBuffer(url: string, ctx: AudioContext): Promise<AudioBuffer> {
  const response = await fetch(url)
  const arrayBuf = await response.arrayBuffer()
  return ctx.decodeAudioData(arrayBuf)
}
