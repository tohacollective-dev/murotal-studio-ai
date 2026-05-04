import { APP_NAME } from '@/utils/constants'

export default function Header() {
  return (
    <header className="flex h-14 items-center justify-between border-b border-surface-border bg-surface px-6">
      <div className="flex items-center gap-3">
        <span className="text-brand-400 text-xl">🎙</span>
        <span className="font-semibold text-white tracking-tight">{APP_NAME}</span>
        <span className="rounded bg-brand-900 px-1.5 py-0.5 text-[10px] font-bold text-brand-400 uppercase tracking-wider">
          Beta
        </span>
      </div>

      <nav className="flex items-center gap-1 text-sm text-slate-400">
        <a href="/dashboard" className="rounded-md px-3 py-1.5 hover:bg-surface-card hover:text-white transition-colors">
          Dashboard
        </a>
        <a href="#" className="rounded-md px-3 py-1.5 hover:bg-surface-card hover:text-white transition-colors">
          Projects
        </a>
        <a href="#" className="rounded-md px-3 py-1.5 hover:bg-surface-card hover:text-white transition-colors">
          Docs
        </a>
      </nav>
    </header>
  )
}
