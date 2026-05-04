'use client'

import { useRef, useState } from 'react'
import PageWrapper       from '@/components/layout/PageWrapper'
import Card              from '@/components/ui/Card'
import Badge             from '@/components/ui/Badge'
import { AudioUploader, AudioWavePlayer } from '@/modules/audio'
import type { AudioFileInfo, AudioWavePlayerRef } from '@/modules/audio'
import { Timeline }                       from '@/modules/timeline'
import { AyahTextPanel }                  from '@/modules/text'
import { SURAH_AL_FATIHA }                from '@/modules/text'
import type { AyahData }                  from '@/modules/text'
import { VideoExporter }                  from '@/modules/video'
import { TemplatePicker, DEFAULT_TEMPLATE } from '@/modules/template'
import type { TimelineSegment, TemplateConfig } from '@/types'

// Stub timeline segments (will come from AI analysis later)
const STUB_SEGMENTS: TimelineSegment[] = [
  {
    id: '1', startMs: 0,     endMs: 5200,  confidence: 0.97,
    ayah: { id: '1:1', surah: 1, ayah: 1,
      arabic: 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
      latin: 'Bismillāhir-raḥmānir-raḥīm',
      translation: 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.' },
  },
  {
    id: '2', startMs: 5200,  endMs: 10800, confidence: 0.94,
    ayah: { id: '1:2', surah: 1, ayah: 2,
      arabic: 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ',
      latin: 'Alḥamdu lillāhi rabbil-ʿālamīn',
      translation: 'Segala puji bagi Allah, Tuhan seluruh alam,' },
  },
  {
    id: '3', startMs: 10800, endMs: 14500, confidence: 0.91,
    ayah: { id: '1:3', surah: 1, ayah: 3,
      arabic: 'ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
      latin: 'Ar-raḥmānir-raḥīm',
      translation: 'Yang Maha Pengasih, Maha Penyayang,' },
  },
  {
    id: '4', startMs: 14500, endMs: 18200, confidence: 0.88,
    ayah: { id: '1:4', surah: 1, ayah: 4,
      arabic: 'مَٰلِكِ يَوۡمِ ٱلدِّينِ',
      latin: 'Māliki yawmid-dīn',
      translation: 'Pemilik hari pembalasan.' },
  },
]

export default function DashboardPage() {
  const [audioUrl,  setAudioUrl]  = useState<string | null>(null)
  const [currentMs, setCurrentMs] = useState(0)

  // Ref to AudioWavePlayer — lets us seek from ayah / segment clicks
  const playerRef = useRef<AudioWavePlayerRef>(null)

  // Active display template
  const [activeTemplate, setActiveTemplate] = useState<TemplateConfig>(DEFAULT_TEMPLATE)

  function handleUploadComplete(info: AudioFileInfo) {
    setAudioUrl(info.objectUrl)
  }

  /** Seek audio to the start of a clicked ayah */
  function handleAyahClick(ayah: AyahData) {
    playerRef.current?.seekTo(ayah.startMs / 1000)
  }

  /** Seek audio to the start of a clicked timeline segment */
  function handleSegmentClick(segment: TimelineSegment) {
    playerRef.current?.seekTo(segment.startMs / 1000)
  }

  return (
    <PageWrapper title="Dashboard">
      <div className="grid grid-cols-12 gap-5">

        {/* ── Left column: Audio + Timeline ── */}
        <div className="col-span-7 flex flex-col gap-5">

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Ayat Terdeteksi', value: STUB_SEGMENTS.length, badge: 'default' as const },
              { label: 'Akurasi Rata-rata', value: '93%',              badge: 'success' as const },
              { label: 'Durasi',             value: '0:38',            badge: 'info'    as const },
            ].map((stat) => (
              <Card key={stat.label} className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{stat.label}</span>
                <Badge label={String(stat.value)} variant={stat.badge} />
              </Card>
            ))}
          </div>

          {/* Audio */}
          {audioUrl
            ? <AudioWavePlayer ref={playerRef} src={audioUrl} onTimeUpdate={setCurrentMs} />
            : (
              <Card padded={false} className="overflow-hidden">
                <div className="border-b border-surface-border px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Audio
                </div>
                <div className="p-4">
                  <AudioUploader onUploadComplete={handleUploadComplete} />
                </div>
              </Card>
            )
          }

          {/* Timeline list */}
          <Card padded={false} className="overflow-hidden">
            <div className="border-b border-surface-border px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Segmen
            </div>
            <div className="max-h-72 overflow-y-auto p-4">
              <Timeline
                segments={STUB_SEGMENTS}
                currentMs={currentMs}
                onSegmentClick={handleSegmentClick}
              />
            </div>
          </Card>
        </div>

        {/* ── Right column: Text + Export ── */}
        <div className="col-span-5 flex flex-col gap-5">

          {/* Template picker */}
          <TemplatePicker
            activeId={activeTemplate.id}
            onSelect={setActiveTemplate}
          />

          {/* Ayah text panel — synced to currentMs + active template */}
          <AyahTextPanel
            surah={SURAH_AL_FATIHA}
            currentMs={currentMs}
            onAyahClick={handleAyahClick}
            template={activeTemplate}
          />

          {/* Video generator — receives audio, ayahs, and active template */}
          <VideoExporter
            audioUrl={audioUrl}
            ayahs={SURAH_AL_FATIHA.ayahs}
            surahName={SURAH_AL_FATIHA.name}
            template={activeTemplate}
          />
        </div>

      </div>
    </PageWrapper>
  )
}
