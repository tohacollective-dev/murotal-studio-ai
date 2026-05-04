import type { Ayah } from '@/types'
import Card from '@/components/ui/Card'

interface AyahCardProps {
  ayah: Ayah
  showLatin?:       boolean
  showTranslation?: boolean
}

export default function AyahCard({
  ayah,
  showLatin       = true,
  showTranslation = true,
}: AyahCardProps) {
  return (
    <Card className="flex flex-col gap-3">
      {/* Surah : Ayah reference */}
      <p className="text-xs font-medium text-slate-500">
        Surah {ayah.surah} — Ayah {ayah.ayah}
      </p>

      {/* Arabic */}
      <p className="text-right font-arabic text-2xl leading-loose text-white">
        {ayah.arabic}
      </p>

      {/* Latin transliteration */}
      {showLatin && (
        <p className="text-sm italic text-slate-400">{ayah.latin}</p>
      )}

      {/* Translation */}
      {showTranslation && (
        <p className="border-t border-surface-border pt-3 text-sm text-slate-300">
          {ayah.translation}
        </p>
      )}
    </Card>
  )
}
