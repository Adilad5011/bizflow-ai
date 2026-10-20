import { AlertTriangle, CheckCircle2, Circle, Info, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'running' | 'neutral'

const TONE_STYLES: Record<BadgeTone, string> = {
  success: 'bg-success/10 text-success ring-success/25',
  danger: 'bg-destructive/10 text-destructive ring-destructive/25',
  warning: 'bg-warning/15 text-[oklch(0.5_0.13_60)] ring-warning/35',
  info: 'bg-info/10 text-[oklch(0.48_0.11_225)] ring-info/30',
  running: 'bg-primary/10 text-primary ring-primary/25',
  neutral: 'bg-muted text-muted-foreground ring-border',
}

const TONE_ICON = {
  success: CheckCircle2,
  danger: XCircle,
  warning: ShieldAlert,
  info: Info,
  running: Loader2,
  neutral: Circle,
}

const LABEL_TONES: Record<string, BadgeTone> = {
  completed: 'success',
  success: 'success',
  verified: 'success',
  approved: 'success',
  failed: 'danger',
  rejected: 'danger',
  needs_review: 'warning',
  'needs review': 'warning',
  pending: 'neutral',
  running: 'running',
  info: 'info',
  'n/a': 'neutral',
  'not required': 'neutral',
  high: 'danger',
  medium: 'warning',
  low: 'info',
}

const PRETTY: Record<string, string> = {
  needs_review: 'Needs Review',
  completed: 'Completed',
  failed: 'Failed',
  pending: 'Pending',
  running: 'Running',
  approved: 'Approved',
  rejected: 'Rejected',
}

interface StatusBadgeProps {
  status: string
  tone?: BadgeTone
  label?: string
  showIcon?: boolean
  className?: string
}

export function StatusBadge({ status, tone, label, showIcon = true, className }: StatusBadgeProps) {
  const key = status.toLowerCase()
  const resolvedTone = tone ?? LABEL_TONES[key] ?? 'neutral'
  const Icon = key === 'needs review' || key === 'needs_review' ? AlertTriangle : TONE_ICON[resolvedTone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONE_STYLES[resolvedTone],
        className,
      )}
    >
      {showIcon && <Icon className={cn('size-3', resolvedTone === 'running' && 'animate-spin')} aria-hidden="true" />}
      {label ?? PRETTY[key] ?? status}
    </span>
  )
}

export function SimulatedTag({ className, children = 'Simulated' }: { className?: string; children?: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-dashed border-info/50 bg-info/5 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[oklch(0.48_0.11_225)]',
        className,
      )}
    >
      {children}
    </span>
  )
}
