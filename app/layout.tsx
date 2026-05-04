import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title:       'Murotal Studio AI',
  description: 'AI-powered murotal content production for YouTube creators.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface text-slate-200">
        {children}
      </body>
    </html>
  )
}
