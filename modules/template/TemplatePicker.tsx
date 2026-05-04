'use client'

import { cn } from '@/utils/cn'
import type { TemplateConfig } from '@/types/template.types'
import { ALL_TEMPLATES } from './templates'

// ─── Types ────────────────────────────────────────────────────────────────────

interface TemplatePickerProps {
  activeId:  string
  onSelect:  (template: TemplateConfig) => void
  className?: string
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function TemplatePicker({
  activeId,
  onSelect,
  className,
}: TemplatePickerProps) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>

      {/* Section label */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Template
        </span>
        <div className="h-px flex-1 bg-surface-border/60" />
      </div>

      {/* Template cards — horizontal row */}
      <div className="grid grid-cols-2 gap-3">
        {ALL_TEMPLATES.map((tpl) => (
          <TemplateCard
            key={tpl.id}
            template={tpl}
            isActive={tpl.id === activeId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  )
}

// ─── TemplateCard ─────────────────────────────────────────────────────────────

function TemplateCard({
  template,
  isActive,
  onSelect,
}: {
  template: TemplateConfig
  isActive: boolean
  onSelect: (t: TemplateConfig) => void
}) {
  const c = template.colors

  return (
    <button
      onClick={() => onSelect(template)}
      aria-pressed={isActive}
      className={cn(
        'group relative flex flex-col gap-2.5 rounded-xl border p-3 text-left',
        'transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        isActive
          ? 'border-brand-500/70 bg-brand-500/[0.06]'
          : 'border-surface-border bg-surface-card hover:border-surface-border/80 hover:bg-surface-border/10',
      )}
    >
      {/* ── Colour preview strip ── */}
      <div
        className="relative h-14 w-full overflow-hidden rounded-lg"
        style={{ background: c.background, border: `1px solid ${c.border}` }}
      >
        {/* Fake left accent bar */}
        <div
          className="absolute inset-y-0 left-0 w-[3px] rounded-r-full"
          style={{ background: c.accent }}
        />

        {/* Fake Arabic line */}
        <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
          <div
            className="h-2 w-16 rounded-full"
            style={{ background: c.arabicActive, opacity: 0.85 }}
          />
          <div
            className="h-1.5 w-10 rounded-full"
            style={{ background: c.latinActive, opacity: 0.6 }}
          />
          <div
            className="h-1.5 w-14 rounded-full"
            style={{ background: c.transIdle, opacity: 0.5 }}
          />
        </div>

        {/* Fake progress bar at bottom */}
        <div
          className="absolute bottom-0 left-0 h-[3px] w-1/2 rounded-full"
          style={{ background: c.accent }}
        />
        <div
          className="absolute bottom-0 left-0 h-[3px] w-full"
          style={{ background: c.trackBg }}
        />
      </div>

      {/* ── Name + description ── */}
      <div>
        <p className={cn(
          'text-xs font-semibold transition-colors',
          isActive ? 'text-brand-300' : 'text-slate-300 group-hover:text-white',
        )}>
          {template.name}
        </p>
        <p className="text-[10px] text-slate-500 leading-snug mt-0.5">
          {template.description}
        </p>
      </div>

      {/* ── Active checkmark ── */}
      {isActive && (
        <div className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-500">
          <svg width="8" height="7" viewBox="0 0 8 7" fill="none" aria-hidden>
            <path d="M1 3.5L3 5.5L7 1.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      )}
    </button>
  )
}
