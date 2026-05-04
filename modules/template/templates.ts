import type { TemplateConfig } from '@/types/template.types'

// ─────────────────────────────────────────────────────────────────────────────
// Template 1 — Minimal Light
// Clean white canvas, blue accent, standard Inter + Amiri.
// Ideal for: educational content, daytime use.
// ─────────────────────────────────────────────────────────────────────────────

export const TEMPLATE_MINIMAL_LIGHT: TemplateConfig = {
  id:          'minimal-light',
  name:        'Minimal Light',
  description: 'Clean white, blue accent',

  font: {
    arabic:     "'Amiri', serif",
    latin:      "'Inter', sans-serif",
    sizeArabic: '1.75rem',
    sizeLatin:  '0.875rem',
  },

  colors: {
    background:   '#ffffff',
    border:       '#e2e8f0',
    headerBg:     '#f8fafc',
    accent:       '#2563eb',          // blue-600
    accentRowBg:  'rgba(37,99,235,0.06)',
    arabicActive: '#0f172a',          // slate-900
    arabicIdle:   '#64748b',          // slate-500
    latinActive:  '#1d4ed8',          // blue-700
    latinIdle:    '#94a3b8',          // slate-400
    transActive:  '#334155',          // slate-700
    transIdle:    '#94a3b8',          // slate-400
    badgeBg:      'rgba(37,99,235,0.1)',
    badgeText:    '#1d4ed8',
    trackBg:      '#e2e8f0',
  },

  textStyle: {
    arabicWeight:        '400',
    arabicLetterSpacing: '0.01em',
    arabicLineHeight:    '2.4',
    latinFontStyle:      'normal',
    latinLineHeight:     '1.6',
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Template 2 — Dark Cinematic
// Near-black canvas, warm gold accent, generous spacing.
// Ideal for: YouTube thumbnails, cinematic video content.
// ─────────────────────────────────────────────────────────────────────────────

export const TEMPLATE_DARK_CINEMATIC: TemplateConfig = {
  id:          'dark-cinematic',
  name:        'Dark Cinematic',
  description: 'Midnight black, gold accent',

  font: {
    arabic:     "'Amiri', serif",
    latin:      "'Inter', sans-serif",
    sizeArabic: '2rem',
    sizeLatin:  '0.875rem',
  },

  colors: {
    background:   '#07080d',          // near-black
    border:       'rgba(212,168,83,0.15)',
    headerBg:     '#0d0f16',
    accent:       '#d4a853',          // warm gold
    accentRowBg:  'rgba(212,168,83,0.07)',
    arabicActive: '#f5e6c0',          // warm cream
    arabicIdle:   'rgba(245,230,192,0.35)',
    latinActive:  '#d4a853',          // gold
    latinIdle:    'rgba(212,168,83,0.35)',
    transActive:  '#c4b79a',          // muted warm
    transIdle:    'rgba(196,183,154,0.35)',
    badgeBg:      'rgba(212,168,83,0.15)',
    badgeText:    '#d4a853',
    trackBg:      'rgba(212,168,83,0.12)',
  },

  textStyle: {
    arabicWeight:        '400',
    arabicLetterSpacing: '0.04em',
    arabicLineHeight:    '2.6',
    latinFontStyle:      'italic',
    latinLineHeight:     '1.7',
  },
}

// ─── Registry — add new templates here ───────────────────────────────────────

export const ALL_TEMPLATES: TemplateConfig[] = [
  TEMPLATE_MINIMAL_LIGHT,
  TEMPLATE_DARK_CINEMATIC,
]

export const DEFAULT_TEMPLATE = TEMPLATE_DARK_CINEMATIC
