import type { AyahData }      from '@/modules/text'
import type { TemplateConfig } from '@/types/template.types'

// ─── Options ─────────────────────────────────────────────────────────────────

export interface RenderFrameOptions {
  ayah:        AyahData
  surahName:   string          // e.g. "Al-Fatihah"
  totalAyahs:  number
  template:    TemplateConfig
  layers: {
    arabic:      boolean
    latin:       boolean
    translation: boolean
  }
  width:       number          // canvas width  (e.g. 1280)
  height:      number          // canvas height (e.g. 720)
  /** 0–100 — drives the bottom progress strip */
  progressPct: number
}

// ─── Main draw function ───────────────────────────────────────────────────────

/**
 * Renders one video frame onto `ctx`.
 * Pure function — no React, no side-effects, fully synchronous.
 * Call once per ayah; swap ctx for the next ayah when the timestamp advances.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  opts: RenderFrameOptions,
): void {
  const { ayah, surahName, totalAyahs, template: t, layers, width, height, progressPct } = opts
  const c  = t.colors
  const ts = t.textStyle

  ctx.save()

  // ── Background ─────────────────────────────────────────────────────────────
  ctx.fillStyle = c.background
  ctx.fillRect(0, 0, width, height)

  // ── Left accent bar ────────────────────────────────────────────────────────
  const barW = Math.max(4, Math.round(width * 0.0045))
  ctx.fillStyle = c.accent
  ctx.fillRect(0, 0, barW, height)

  // ── Layout constants ───────────────────────────────────────────────────────
  const mx      = Math.round(width * 0.065)   // horizontal margin
  const contentX = barW + Math.round(width * 0.03)
  const contentW = width - contentX - mx
  const scale   = width / 1280               // scale all sizes to canvas width

  // ── Header: surah name (left) + ayah badge (right) ────────────────────────
  const headerY = Math.round(height * 0.1)
  const headerSize = Math.round(14 * scale)

  ctx.font      = `500 ${headerSize}px Inter, system-ui, sans-serif`
  ctx.fillStyle = c.arabicIdle
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(surahName, contentX, headerY)

  // Ayah badge pill (right side)
  const badgeText  = `${ayah.ayah} / ${totalAyahs}`
  const badgePad   = Math.round(8 * scale)
  const badgeH     = Math.round(24 * scale)
  const badgeFont  = `700 ${Math.round(12 * scale)}px Inter, system-ui, sans-serif`
  ctx.font         = badgeFont
  const badgeTW    = ctx.measureText(badgeText).width
  const badgeW     = badgeTW + badgePad * 2
  const badgeX     = width - mx - badgeW
  const badgeY     = headerY - badgeH / 2

  // Badge background
  ctx.fillStyle = c.badgeBg
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, Math.round(6 * scale))

  // Badge text
  ctx.fillStyle    = c.badgeText
  ctx.textAlign    = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(badgeText, badgeX + badgeW / 2, headerY)

  // ── Horizontal rule ────────────────────────────────────────────────────────
  const ruleY = headerY + Math.round(height * 0.045)
  ctx.strokeStyle = c.border
  ctx.lineWidth   = Math.max(1, Math.round(scale))
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.moveTo(contentX, ruleY)
  ctx.lineTo(width - mx, ruleY)
  ctx.stroke()
  ctx.globalAlpha = 1

  // ── Text zone — centred vertically in the lower 80% ───────────────────────
  // Measure how many text blocks we're showing so we can centre the group.
  const textBlocks: Array<() => void> = []
  let   blockCursor = 0

  const arabicSize = Math.round(parseFloat(t.font.sizeArabic) * scale * 28)  // convert rem→px
  const latinSize  = Math.round(parseFloat(t.font.sizeLatin)  * scale * 28)

  const startY  = ruleY + Math.round(height * 0.06)
  const bottomY = height - Math.round(height * 0.1)   // above progress strip
  const zoneH   = bottomY - startY

  // Calculate total text height to centre the group
  let totalTextH = 0
  if (layers.arabic)      totalTextH += arabicSize  * parseFloat(ts.arabicLineHeight)
  if (layers.latin)       totalTextH += latinSize   * parseFloat(ts.latinLineHeight) + Math.round(12 * scale)
  if (layers.translation) totalTextH += latinSize   * parseFloat(ts.latinLineHeight) + Math.round(12 * scale)

  let   textY = startY + (zoneH - totalTextH) / 2

  // ── Arabic ─────────────────────────────────────────────────────────────────
  if (layers.arabic) {
    const lineH = arabicSize * parseFloat(ts.arabicLineHeight)
    ctx.font          = `${ts.arabicWeight} ${arabicSize}px Amiri, serif`
    ctx.fillStyle     = c.arabicActive
    ctx.textAlign     = 'right'
    ctx.textBaseline  = 'top'
    ctx.direction     = 'rtl'

    wrapText(ctx, ayah.arabic, width - mx, textY, contentW, lineH)
    const linesAr = measureLines(ctx, ayah.arabic, contentW)
    textY += linesAr * lineH

    ctx.direction = 'ltr'
  }

  // ── Latin transliteration ──────────────────────────────────────────────────
  if (layers.latin) {
    textY += Math.round(16 * scale)
    const lineH = latinSize * parseFloat(ts.latinLineHeight)
    ctx.font         = `${ts.latinFontStyle} ${latinSize}px Inter, system-ui, sans-serif`
    ctx.fillStyle    = c.latinActive
    ctx.textAlign    = 'center'
    ctx.textBaseline = 'top'
    ctx.direction    = 'ltr'

    wrapText(ctx, ayah.latin, width / 2, textY, contentW * 0.8, lineH)
    const linesLa = measureLines(ctx, ayah.latin, contentW * 0.8)
    textY += linesLa * lineH
  }

  // ── Translation ────────────────────────────────────────────────────────────
  if (layers.translation) {
    textY += Math.round(20 * scale)

    // Separator line
    ctx.strokeStyle  = c.border
    ctx.lineWidth    = Math.max(1, Math.round(scale))
    ctx.globalAlpha  = 0.35
    const sepX       = width / 2
    const sepHalfW   = Math.round(contentW * 0.25)
    ctx.beginPath()
    ctx.moveTo(sepX - sepHalfW, textY)
    ctx.lineTo(sepX + sepHalfW, textY)
    ctx.stroke()
    ctx.globalAlpha = 1

    textY += Math.round(16 * scale)

    const lineH = latinSize * parseFloat(ts.latinLineHeight)
    ctx.font         = `400 ${latinSize}px Inter, system-ui, sans-serif`
    ctx.fillStyle    = c.transActive
    ctx.textAlign    = 'center'
    ctx.textBaseline = 'top'

    wrapText(ctx, ayah.translation, width / 2, textY, contentW * 0.75, lineH)
  }

  // ── Bottom progress strip ─────────────────────────────────────────────────
  const stripH = Math.max(3, Math.round(height * 0.006))
  const stripY = height - stripH

  ctx.fillStyle = c.trackBg
  ctx.fillRect(0, stripY, width, stripH)

  ctx.fillStyle = c.accent
  ctx.fillRect(0, stripY, Math.round(width * (progressPct / 100)), stripH)

  ctx.restore()
}

// ─── Preview helper ───────────────────────────────────────────────────────────

/**
 * Returns the canvas as a data-URL PNG for display in an <img> tag.
 * Creates a temporary offscreen canvas — does NOT touch any DOM element.
 */
export function renderFrameToDataURL(opts: RenderFrameOptions): string {
  if (typeof document === 'undefined') return ''
  const canvas = document.createElement('canvas')
  canvas.width  = opts.width
  canvas.height = opts.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  renderFrame(ctx, opts)
  return canvas.toDataURL('image/png')
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Draws wrapped text; returns when text overflows maxWidth */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words   = text.split(' ')
  let   line    = ''
  let   cursorY = y

  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' '
    if (ctx.measureText(test).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, cursorY)
      line    = words[i] + ' '
      cursorY += lineHeight
    } else {
      line = test
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), x, cursorY)
}

/** Estimates how many lines a text string will occupy */
function measureLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): number {
  const words = text.split(' ')
  let line    = ''
  let lines   = 1

  for (let i = 0; i < words.length; i++) {
    const test = line + words[i] + ' '
    if (ctx.measureText(test).width > maxWidth && i > 0) {
      line  = words[i] + ' '
      lines++
    } else {
      line = test
    }
  }
  return lines
}

/** Draws a filled rounded rectangle */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  w: number, h: number,
  r: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
  ctx.fill()
}
