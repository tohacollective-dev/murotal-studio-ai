'use client'

import type { ExportConfig } from '@/types'
import Card from '@/components/ui/Card'

interface VideoPreviewProps {
  config: ExportConfig
}

export default function VideoPreview({ config }: VideoPreviewProps) {
  return (
    <Card className="flex flex-col gap-3">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Preview</p>

      {/* Simulated 16:9 canvas */}
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
          {config.includeArabic && (
            <p className="font-arabic text-2xl leading-loose text-white">
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
            </p>
          )}
          {config.includeLatin && (
            <p className="text-sm italic text-slate-400">
              Bismillāhir-raḥmānir-raḥīm
            </p>
          )}
          {config.includeTranslation && (
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              In the name of Allah, the Most Gracious, the Most Merciful.
            </p>
          )}
        </div>
      </div>

      <p className="text-right text-xs text-slate-600">
        {config.resolution} · {config.format.toUpperCase()}
      </p>
    </Card>
  )
}
