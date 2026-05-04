'use client'

import { useState } from 'react'
import type { Ayah } from '@/types'
import AyahCard from './AyahCard'
import Button from '@/components/ui/Button'

interface TextPanelProps {
  ayahs: Ayah[]
}

export default function TextPanel({ ayahs }: TextPanelProps) {
  const [showLatin,       setShowLatin]       = useState(true)
  const [showTranslation, setShowTranslation] = useState(true)

  if (ayahs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <span className="text-3xl">📖</span>
        <p>Ayah text will appear once the timeline is ready.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Display toggles */}
      <div className="flex gap-2">
        <Button
          variant={showLatin ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setShowLatin(!showLatin)}
        >
          Latin
        </Button>
        <Button
          variant={showTranslation ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setShowTranslation(!showTranslation)}
        >
          Translation
        </Button>
      </div>

      {/* Ayah list */}
      <div className="flex flex-col gap-3">
        {ayahs.map((ayah) => (
          <AyahCard
            key={ayah.id}
            ayah={ayah}
            showLatin={showLatin}
            showTranslation={showTranslation}
          />
        ))}
      </div>
    </div>
  )
}
