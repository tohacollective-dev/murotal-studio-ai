// ─── Template system ─────────────────────────────────────────────────────────
// A TemplateConfig drives all visual aspects of the text display panel.
// Add new templates by creating a TemplateConfig object — no component edits needed.

export interface TemplateFont {
  /** CSS font-family for Arabic text */
  arabic: string
  /** CSS font-family for Latin transliteration + translation */
  latin:  string
  /** CSS font-size for Arabic lines, e.g. "2rem" */
  sizeArabic: string
  /** CSS font-size for Latin lines, e.g. "0.875rem" */
  sizeLatin:  string
}

export interface TemplateColors {
  /** Panel background */
  background:       string
  /** Divider / border lines */
  border:           string
  /** Header section background */
  headerBg:         string
  /** Primary accent — left bar, progress fill, active badge ring */
  accent:           string
  /** Subtle tint for the active row background */
  accentRowBg:      string
  /** Arabic text when ayah is active */
  arabicActive:     string
  /** Arabic text when ayah is inactive */
  arabicIdle:       string
  /** Latin transliteration when active */
  latinActive:      string
  /** Latin transliteration when inactive */
  latinIdle:        string
  /** Translation text when active */
  transActive:      string
  /** Translation text when inactive */
  transIdle:        string
  /** Ayah-number badge background */
  badgeBg:          string
  /** Ayah-number badge text */
  badgeText:        string
  /** Progress bar track (background) */
  trackBg:          string
}

export interface TemplateTextStyle {
  /** font-weight for Arabic, e.g. "400" or "700" */
  arabicWeight:        string
  /** letter-spacing for Arabic, e.g. "0.02em" */
  arabicLetterSpacing: string
  /** line-height for Arabic lines */
  arabicLineHeight:    string
  /** "italic" or "normal" for Latin transliteration */
  latinFontStyle:      'italic' | 'normal'
  /** line-height for Latin lines */
  latinLineHeight:     string
}

export interface TemplateConfig {
  id:        string
  /** Short display name shown in the picker */
  name:      string
  /** One-line description */
  description: string
  font:      TemplateFont
  colors:    TemplateColors
  textStyle: TemplateTextStyle
}
