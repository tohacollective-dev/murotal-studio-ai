'use client'

import { cn } from '@/utils/cn'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface NavItem {
  label: string
  href:  string
  icon:  string
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard',          icon: '⊞' },
  { label: 'Audio',     href: '/dashboard/audio',    icon: '🎵' },
  { label: 'Timeline',  href: '/dashboard/timeline', icon: '⏱' },
  { label: 'Text',      href: '/dashboard/text',     icon: '📖' },
  { label: 'Export',    href: '/dashboard/export',   icon: '📤' },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex w-56 flex-col gap-1 border-r border-surface-border bg-surface p-3">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-brand-600/20 text-brand-400'
                : 'text-slate-400 hover:bg-surface-card hover:text-white',
            )}
          >
            <span className="text-base leading-none">{item.icon}</span>
            {item.label}
          </Link>
        )
      })}
    </aside>
  )
}
