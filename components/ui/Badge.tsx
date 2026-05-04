import { cn } from '@/utils/cn'

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info'

interface BadgeProps {
  variant?: BadgeVariant
  label:    string
  className?: string
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-slate-700 text-slate-200',
  success: 'bg-emerald-900 text-emerald-300',
  warning: 'bg-amber-900   text-amber-300',
  error:   'bg-red-900     text-red-300',
  info:    'bg-brand-900   text-brand-300',
}

export default function Badge({ variant = 'default', label, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variantStyles[variant],
        className,
      )}
    >
      {label}
    </span>
  )
}
