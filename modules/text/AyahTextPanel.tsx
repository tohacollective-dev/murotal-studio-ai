'use client'

import { useRef, useState } from 'react'
import { useAyahSync, useActiveAyahScroll } from './useAyahSync'
import type { SurahData, AyahData }         from './data/quranMock'
import SURAH_AL_FATIHA                      from './data/quranMock'
import type { TemplateConfig }              from '@/types/template.types'
import { cn }                               from '@/utils/cn'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AyahTextPanelProps {
  /** Surah to display — defaults to Al-Fatiha mock */
  surah?:      SurahData
  /** Current playback position in ms — drives highlighting */
  currentMs?:  number
  /** Called when user clicks an ayah (e.g. seek audio to its startMs) */
  onAyahClick?: (ayah: AyahData) => void
  /** Optional display template — overrides default dark UI colors */
  template?:   TemplateConfig
  className?:  string
}

// ─── Visibility toggle state ──────────────────────────────────────────────────

interface Visibility {
  arabic:      boolean
  latin:       boolean
  translation: boolean
}

// ─── Derive CSS variables from a TemplateConfig ───────────────────────────────
// Injected on the root container so every child can reference them.

function toCssVars(t: TemplateConfig): React.CSSProperties {
  return {
    '--t-bg':       t.colors.background,
    '--t-border':   t.colors.border,
    '--t-hdr':      t.colors.headerBg,
    '--t-accent':   t.colors.accent,
    '--t-row':      t.colors.accentRowBg,
    '--t-ar-on':    t.colors.arabicActive,
    '--t-ar-off':   t.colors.arabicIdle,
    '--t-la-on':    t.colors.latinActive,
    '--t-la-off':   t.colors.latinIdle,
    '--t-tr-on':    t.colors.transActive,
    '--t-tr-off':   t.colors.transIdle,
    '--t-badge-bg': t.colors.badgeBg,
    '--t-badge-tx': t.colors.badgeText,
    '--t-track':    t.colors.trackBg,
    '--t-ar-font':  t.font.arabic,
    '--t-la-font':  t.font.latin,
    '--t-ar-sz':    t.font.sizeArabic,
    '--t-la-sz':    t.font.sizeLatin,
    '--t-ar-wt':    t.textStyle.arabicWeight,
    '--t-ar-ls':    t.textStyle.arabicLetterSpacing,
    '--t-ar-lh':    t.textStyle.arabicLineHeight,
    '--t-la-fs':    t.textStyle.latinFontStyle,
    '--t-la-lh':    t.textStyle.latinLineHeight,
  } as React.CSSProperties
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AyahTextPanel({
  surah       = SURAH_AL_FATIHA,
  currentMs   = 0,
  onAyahClick,
  template,
  className,
}: AyahTextPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  const [vis, setVis] = useState<Visibility>({
    arabic:      true,
    latin:       true,
    translation: true,
  })

  const { activeId, activeIndex } = useAyahSync(surah.ayahs, currentMs)
  useActiveAyahScroll(scrollRef, activeId)

  function toggle(key: keyof Visibility) {
    setVis((v) => ({ ...v, [key]: !v[key] }))
  }

  const progressPct = surah.ayahs.length > 0
    ? ((activeIndex + 1) / surah.ayahs.length) * 100
    : 0

  // CSS vars injected at root — undefined means native Tailwind colours apply
  const cssVars = template ? toCssVars(template) : {}

  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border overflow-hidden transition-colors duration-300',
        template
          ? 'border-[var(--t-border)] bg-[var(--t-bg)]'
          : 'border-surface-border bg-surface-card',
        className,
      )}
      style={cssVars}
    >

      {/* ── Surah header ───────────────────────────────────────────────────── */}
      <SurahHeader surah={surah} template={template} />

      {/* ── Controls ──────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex items-center justify-between px-4 py-2',
          template ? 'border-b border-[var(--t-border)]' : 'border-b border-surface-border',
        )}
      >
        <div className="flex items-center gap-1">
          <VisToggle label="Arab"       active={vis.arabic}      onClick={() => toggle('arabic')}  template={template} />
          <VisToggle label="Latin"      active={vis.latin}       onClick={() => toggle('latin')}   template={template} />
          <VisToggle label="Terjemahan" active={vis.translation} onClick={() => toggle('translation')} template={template} />
        </div>

        {/* Active ayah counter */}
        <span className="text-[10px] tabular-nums text-slate-600">
          {activeIndex >= 0 ? `Ayah ${activeIndex + 1} / ${surah.ayahs.length}` : `${surah.ayahs.length} ayat`}
        </span>
      </div>

      {/* ── Ayah list ─────────────────────────────────────────────────────── */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overscroll-contain scroll-smooth"
        style={{
          maxHeight: 480,
          // Divider colour via template or Tailwind fallback
          borderColor: template ? 'var(--t-border)' : undefined,
        }}
      >
        {surah.ayahs.map((ayah, idx) => (
          <AyahItem
            key={ayah.id}
            ayah={ayah}
            index={idx}
            isActive={ayah.id === activeId}
            vis={vis}
            template={template}
            onClick={onAyahClick}
          />
        ))}
      </div>

      {/* ── Progress bar ──────────────────────────────────────────────────── */}
      <div
        className={cn(
          'px-4 py-2.5',
          template ? 'border-t border-[var(--t-border)]' : 'border-t border-surface-border',
        )}
      >
        <div className="flex items-center gap-3">
          <div
            className="relative h-1 flex-1 overflow-hidden rounded-full"
            style={{ background: template ? 'var(--t-track)' : undefined }}
          >
            {!template && (
              <div className="absolute inset-0 rounded-full bg-surface-border" />
            )}
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full transition-all duration-300',
                !template && 'bg-brand-500',
              )}
              style={{
                width:      `${progressPct}%`,
                background: template ? 'var(--t-accent)' : undefined,
              }}
            />
          </div>
          <span className="shrink-0 text-[10px] tabular-nums text-slate-600">
            {Math.round(progressPct)}%
          </span>
        </div>
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SurahHeader({
  surah,
  template,
}: {
  surah:    SurahData
  template?: TemplateConfig
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between px-5 py-4',
        template
          ? 'border-b border-[var(--t-border)] bg-[var(--t-hdr)]'
          : 'border-b border-surface-border',
      )}
    >
      {/* Left: number + metadata */}
      <div className="flex items-center gap-3">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-lg"
          style={{
            background: template ? 'var(--t-badge-bg)' : undefined,
          }}
        >
          {!template && (
            <div className="absolute h-9 w-9 rounded-lg bg-brand-600/20" />
          )}
          <span
            className={cn('relative text-sm font-bold', !template && 'text-brand-400')}
            style={{ color: template ? 'var(--t-badge-tx)' : undefined }}
          >
            {surah.number}
          </span>
        </div>
        <div>
          <p
            className={cn('text-sm font-semibold', !template && 'text-white')}
            style={{ color: template ? 'var(--t-ar-on)' : undefined }}
          >
            {surah.name}
          </p>
          <p className="text-[10px] text-slate-500">
            {surah.nameIndo} · {surah.totalAyahs} Ayat · {surah.revelation}
          </p>
        </div>
      </div>

      {/* Right: Arabic name */}
      <p
        className="font-arabic text-2xl leading-none text-slate-300"
        dir="rtl"
        lang="ar"
        style={{
          fontFamily: template ? 'var(--t-ar-font)' : undefined,
          color:      template ? 'var(--t-ar-off)'  : undefined,
        }}
      >
        {surah.nameArabic}
      </p>
    </div>
  )
}

function VisToggle({
  label, active, onClick, template,
}: {
  label:    string
  active:   boolean
  onClick:  () => void
  template?: TemplateConfig
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-full px-2.5 py-1 text-[10px] font-semibold transition-all duration-150',
        !template && (active
          ? 'bg-brand-600/25 text-brand-300'
          : 'text-slate-600 hover:text-slate-400'),
      )}
      style={template ? {
        background: active ? 'var(--t-badge-bg)' : 'transparent',
        color:      active ? 'var(--t-accent)'   : '#64748b',
      } : undefined}
    >
      {label}
    </button>
  )
}

function AyahItem({
  ayah, index, isActive, vis, template, onClick,
}: {
  ayah:      AyahData
  index:     number
  isActive:  boolean
  vis:       Visibility
  template?: TemplateConfig
  onClick?:  (ayah: AyahData) => void
}) {
  return (
    <div
      data-ayah-id={ayah.id}
      onClick={() => onClick?.(ayah)}
      className={cn(
        'relative flex flex-col gap-3 px-5 py-5 transition-all duration-300',
        onClick && 'cursor-pointer',
        // Tailwind fallback colours — only apply when no template
        !template && isActive  && 'bg-brand-500/[0.07]',
        !template && !isActive && 'hover:bg-surface-border/20',
        // Divider between rows
        'border-b last:border-b-0',
        template ? 'border-[var(--t-border)]' : 'border-surface-border/50',
      )}
      style={template ? {
        background: isActive ? 'var(--t-row)' : 'transparent',
      } : undefined}
    >
      {/* Active indicator — left accent bar */}
      <div
        className={cn(
          'absolute inset-y-0 left-0 w-[3px] rounded-r-full transition-all duration-300',
          !template && (isActive ? 'bg-brand-500 opacity-100' : 'bg-transparent opacity-0'),
        )}
        style={template ? {
          background: isActive ? 'var(--t-accent)' : 'transparent',
          opacity:    isActive ? 1 : 0,
        } : undefined}
      />

      {/* Ayah number badge */}
      <AyahBadge number={ayah.ayah} isActive={isActive} template={template} />

      {/* ── Arabic text ──────────────────────────────────────────────────── */}
      {vis.arabic && (
        <p
          className={cn(
            'text-right leading-[2.2] tracking-wide transition-colors duration-300',
            !template && 'font-arabic text-3xl',
            !template && (isActive ? 'text-white' : 'text-slate-300'),
          )}
          dir="rtl"
          lang="ar"
          style={template ? {
            fontFamily:    'var(--t-ar-font)',
            fontSize:      'var(--t-ar-sz)',
            fontWeight:    'var(--t-ar-wt)',
            letterSpacing: 'var(--t-ar-ls)',
            lineHeight:    'var(--t-ar-lh)',
            color:         isActive ? 'var(--t-ar-on)' : 'var(--t-ar-off)',
            direction:     'rtl',
          } : undefined}
        >
          {ayah.arabic}
        </p>
      )}

      {/* ── Latin transliteration ────────────────────────────────────────── */}
      {vis.latin && (
        <p
          className={cn(
            'text-sm leading-relaxed transition-colors duration-300',
            !template && 'italic',
            !template && (isActive ? 'text-brand-300' : 'text-slate-500'),
          )}
          style={template ? {
            fontFamily:  'var(--t-la-font)',
            fontSize:    'var(--t-la-sz)',
            fontStyle:   'var(--t-la-fs)',
            lineHeight:  'var(--t-la-lh)',
            color:       isActive ? 'var(--t-la-on)' : 'var(--t-la-off)',
          } : undefined}
        >
          {ayah.latin}
        </p>
      )}

      {/* ── Indonesian translation ───────────────────────────────────────── */}
      {vis.translation && (
        <p
          className={cn(
            'text-sm leading-relaxed transition-colors duration-300',
            vis.latin ? 'border-t pt-3' : '',
            !template && (isActive ? 'text-slate-200' : 'text-slate-500'),
            template ? (vis.latin ? 'border-[var(--t-border)]' : '') : 'border-surface-border/60',
          )}
          style={template ? {
            fontFamily: 'var(--t-la-font)',
            fontSize:   'var(--t-la-sz)',
            lineHeight: 'var(--t-la-lh)',
            color:      isActive ? 'var(--t-tr-on)' : 'var(--t-tr-off)',
            borderColor: vis.latin ? 'var(--t-border)' : undefined,
          } : undefined}
        >
          {ayah.translation}
        </p>
      )}

      {/* Subtle active glow overlay */}
      {isActive && !template && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-500/5 via-transparent to-transparent" />
      )}
    </div>
  )
}

function AyahBadge({
  number, isActive, template,
}: {
  number:    number
  isActive:  boolean
  template?: TemplateConfig
}) {
  return (
    <div className="flex justify-end">
      <div className="relative flex h-7 w-7 items-center justify-center transition-colors duration-300">
        {/* Octagon shape */}
        <div
          className={cn(
            'absolute inset-0 transition-colors duration-300',
            !template && (isActive ? 'bg-brand-500/25' : 'bg-surface-border/60'),
          )}
          style={{
            clipPath:   'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
            background: template ? 'var(--t-badge-bg)' : undefined,
          }}
        />
        <span
          className={cn(
            'relative text-[10px] font-bold tabular-nums',
            !template && (isActive ? 'text-brand-300' : 'text-slate-500'),
          )}
          style={{ color: template ? 'var(--t-badge-tx)' : undefined }}
        >
          {number}
        </span>
      </div>
    </div>
  )
}
