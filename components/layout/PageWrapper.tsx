import type { ReactNode } from 'react'

interface PageWrapperProps {
  title?:    string
  children:  ReactNode
}

export default function PageWrapper({ title, children }: PageWrapperProps) {
  return (
    <main className="flex flex-1 flex-col overflow-auto">
      {title && (
        <div className="border-b border-surface-border px-6 py-4">
          <h1 className="text-lg font-semibold text-white">{title}</h1>
        </div>
      )}
      <div className="flex-1 p-6">{children}</div>
    </main>
  )
}
