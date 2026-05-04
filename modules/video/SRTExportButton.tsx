'use client'

import { useState } from 'react'
import type { AyahData }  from '@/modules/text'
import type { SRTLayers } from '@/utils/srt'
import { ayahsToSRTEntries, generateSRT, downloadSRT } from '@/utils/srt'
import { cn } from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SRTExportButtonProps {
  ayahs:      AyahData[]
  surahName:  string
  layers:     SRTLayers
  className?: string
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SRTExportButton({
  ayahs,
  surahName,
  layers,
  className,
}: SRTExportButtonProps) {
  const [status, setStatus] = useState<'idle' | 'done'>('idle')

  function handleExport() {
    if (!ayahs.length) return

    // 1. Convert ayahs → SRT entries
    const entries = ayahsToSRTEntries(ayahs, layers)

    // 2. Generate SRT string
    const srt = generateSRT(entries)

    // 3. Trigger browser download
    const filename = surahName
      .toLowerCase()
      .replace(/\s+/g, '-')       // "Al-Fatihah" → "al-fatihah"
    downloadSRT(filename, srt)

    // Brief visual confirmation
    setStatus('done')
    setTimeout(() => setStatus('idle'), 2000)
  }

  const isDone = status === 'done'

  return (
    <button
      onClick={handleExport}
      disabled={!ayahs.length}
      className={cn(
        'flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5',
        'text-sm font-medium transition-all duration-200',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        isDone
          ? 'border-emerald-700/50 bg-emerald-950/40 text-emerald-400'
          : 'border-surface-border bg-surface-card text-slate-300 hover:border-slate-500 hover:text-white',
        !ayahs.length && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      {isDone ? (
        <>
          <CheckIcon />
          SRT Downloaded
        </>
      ) : (
        <>
          <SubtitleIcon />
          Export SRT
        </>
      )}
    </button>
  )
}

// ─── Icon primitives ──────────────────────────────────────────────────────────

function SubtitleIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden>
      <rect x="1" y="3" width="13" height="9" rx="1.5"
        stroke="currentColor" strokeWidth="1.3"/>
      <path d="M3.5 7h4M3.5 9.5h7"
        stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M2.5 7.5L5.5 10.5L11.5 4.5"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
}
