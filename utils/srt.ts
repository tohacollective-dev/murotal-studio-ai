import type { AyahData } from '@/modules/text'

// ─── Types ────────────────────────────────────────────────────────────────────

/** One subtitle entry — mirrors the user's input spec exactly. */
export interface SRTEntry {
  id:    number
  /** Start time in seconds (e.g. 5.2) */
  start: number
  /** End time in seconds (e.g. 9.8) */
  end:   number
  /** One or more lines of subtitle text */
  text:  string
}

/** Which text layers to include when building entries from AyahData */
export interface SRTLayers {
  arabic:      boolean
  latin:       boolean
  translation: boolean
}

// ─── Core: timestamp formatter ────────────────────────────────────────────────

/**
 * Converts a time value in seconds to the SRT timestamp format.
 *
 * SRT spec: `HH:MM:SS,mmm`
 *
 * @example
 *   formatSRTTime(0)      → "00:00:00,000"
 *   formatSRTTime(5.2)    → "00:00:05,200"
 *   formatSRTTime(3723.4) → "01:02:03,400"
 */
export function formatSRTTime(seconds: number): string {
  // Clamp negatives to zero — degenerate timestamps should not produce negative SRT times
  const safe     = Math.max(0, seconds)
  const totalMs  = Math.round(safe * 1000)
  const ms       = totalMs % 1000
  const s        = Math.floor(totalMs / 1000) % 60
  const m        = Math.floor(totalMs / 60_000) % 60
  const h        = Math.floor(totalMs / 3_600_000)

  return (
    String(h).padStart(2, '0') + ':' +
    String(m).padStart(2, '0') + ':' +
    String(s).padStart(2, '0') + ',' +
    String(ms).padStart(3, '0')
  )
}

// ─── Core: SRT generator ──────────────────────────────────────────────────────

/**
 * Converts an array of SRTEntry objects into a valid SRT string.
 *
 * Output format per block:
 * ```
 * 1
 * 00:00:00,000 --> 00:00:05,200
 * Bismillah...
 *
 * 2
 * 00:00:05,200 --> 00:00:09,800
 * Alhamdulillah...
 * ```
 *
 * Rules enforced:
 * - Entries are sorted by start time before indexing
 * - Entries are re-indexed starting at 1 (regardless of input id values)
 * - Blocks are separated by exactly one blank line
 * - end time is clamped to be at least 100 ms after start
 * - Trailing newline is omitted for cleanliness
 */
export function generateSRT(entries: SRTEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.start - b.start)

  return sorted
    .map((entry, i) => {
      const index = i + 1
      // Ensure end is always after start (min 100 ms gap)
      const end       = Math.max(entry.end, entry.start + 0.1)
      const timeRange = `${formatSRTTime(entry.start)} --> ${formatSRTTime(end)}`
      return `${index}\n${timeRange}\n${entry.text.trim()}`
    })
    .join('\n\n')
}

// ─── Line splitting for long text ─────────────────────────────────────────────

/**
 * Splits a long Arabic or Latin string at word boundaries so no line exceeds
 * `maxChars` characters.  Arabic text is treated as right-to-left visually
 * but split at spaces like any other language.
 *
 * Falls back to the original string if it is already within limits.
 */
export function splitLongLine(text: string, maxChars = 60): string {
  if (text.length <= maxChars) return text

  const words  = text.split(' ')
  const lines: string[] = []
  let   current         = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > maxChars && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)

  return lines.join('\n')
}

// ─── Bridge: AyahData[] → SRTEntry[] ─────────────────────────────────────────

/**
 * Converts AyahData (which uses `startMs`/`endMs` in milliseconds)
 * into the seconds-based SRTEntry array expected by generateSRT().
 *
 * Text is assembled from whichever layers are enabled.
 * Long lines are split at word boundaries to stay within SRT player limits.
 * Empty layers are silently omitted.
 */
export function ayahsToSRTEntries(
  ayahs:  AyahData[],
  layers: SRTLayers,
  maxLineChars = 60,
): SRTEntry[] {
  return ayahs.map((ayah, i) => {
    const lines: string[] = []
    if (layers.arabic      && ayah.arabic)      lines.push(splitLongLine(ayah.arabic,      maxLineChars))
    if (layers.latin       && ayah.latin)        lines.push(splitLongLine(ayah.latin,       maxLineChars))
    if (layers.translation && ayah.translation)  lines.push(splitLongLine(ayah.translation, maxLineChars))

    return {
      id:    i + 1,
      start: ayah.startMs / 1000,
      end:   ayah.endMs   / 1000,
      text:  lines.join('\n') || `Ayah ${ayah.ayah}`,
    }
  })
}

// ─── Download helper ──────────────────────────────────────────────────────────

/**
 * Triggers a browser download of the generated SRT content.
 * Uses a UTF-8 BOM to ensure Arabic characters are decoded correctly by
 * media players that default to a legacy encoding.
 *
 * @param filename  e.g. "surah-al-fatiha" — .srt extension is added automatically
 * @param content   Output of generateSRT()
 */
export function downloadSRT(filename: string, content: string): void {
  // UTF-8 BOM (EF BB BF) ensures Arabic characters render correctly in players
  const bom  = '﻿'
  const blob = new Blob([bom + content], { type: 'text/plain;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')

  a.href     = url
  a.download = filename.endsWith('.srt') ? filename : `${filename}.srt`
  a.click()

  setTimeout(() => URL.revokeObjectURL(url), 100)
}
