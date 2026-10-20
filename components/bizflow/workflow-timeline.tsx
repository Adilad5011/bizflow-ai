import { AlertTriangle, Check, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StepStatus, WorkflowStep } from '@/lib/types'
import { StatusBadge } from './status-badge'

const NODE_STYLES: Record<StepStatus, string> = {
  pending: 'border-border bg-card text-muted-foreground',
  running: 'border-primary bg-primary/10 text-primary',
  completed: 'border-success bg-success text-white',
  failed: 'border-destructive bg-destructive text-white',
  needs_review: 'border-warning bg-warning text-amber-950',
}

function NodeIcon({ status, index }: { status: StepStatus; index: number }) {
  if (status === 'completed') return <Check className="size-4" aria-hidden="true" />
  if (status === 'failed') return <X className="size-4" aria-hidden="true" />
  if (status === 'needs_review') return <AlertTriangle className="size-3.5" aria-hidden="true" />
  if (status === 'running') return <Loader2 className="size-4 animate-spin" aria-hidden="true" />
  return <span className="text-xs font-semibold">{index + 1}</span>
}

interface WorkflowTimelineProps {
  steps: WorkflowStep[]
  compact?: boolean
}

export function WorkflowTimeline({ steps, compact = false }: WorkflowTimelineProps) {
  return (
    <ol className="flex flex-col" aria-label="Workflow steps">
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1
        return (
          <li key={step.key} className="relative flex gap-4 pb-5 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-4 top-9 -bottom-0 w-px -translate-x-1/2',
                  step.status === 'completed' ? 'bg-success/50' : 'bg-border',
                )}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                NODE_STYLES[step.status],
              )}
            >
              <NodeIcon status={step.status} index={i} />
            </span>
            <div className={cn('min-w-0 flex-1', !compact && 'rounded-lg border border-border bg-card p-3')}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">{step.name}</p>
                <StatusBadge status={step.status} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
              {!compact && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <p className="font-mono text-[11px] text-muted-foreground">
                    <span className="rounded bg-muted px-1 py-0.5">simulated tool call</span> {step.tool}()
                  </p>
                  {step.output && (
                    <p
                      className={cn(
                        'rounded-md px-2.5 py-1.5 text-xs leading-relaxed',
                        step.status === 'failed'
                          ? 'bg-destructive/5 text-destructive'
                          : step.status === 'needs_review'
                            ? 'bg-warning/10 text-[oklch(0.45_0.12_60)]'
                            : 'bg-muted text-foreground',
                      )}
                    >
                      {step.output}
                    </p>
                  )}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
