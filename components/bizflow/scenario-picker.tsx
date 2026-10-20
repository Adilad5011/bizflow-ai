'use client'

import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Scenario } from '@/lib/types'

export const SCENARIOS: { value: Scenario; label: string; description: string; icon: typeof CheckCircle2; active: string }[] = [
  { value: 'success', label: 'Success', description: 'All steps pass verification', icon: CheckCircle2, active: 'border-success bg-success/5 text-success' },
  { value: 'failure', label: 'Failure', description: 'Order lookup times out', icon: XCircle, active: 'border-destructive bg-destructive/5 text-destructive' },
  { value: 'approval', label: 'Needs Human Approval', description: 'Refund exceeds auto limit', icon: ShieldAlert, active: 'border-warning bg-warning/10 text-[oklch(0.5_0.13_60)]' },
]

interface ScenarioPickerProps {
  value: Scenario
  onChange: (value: Scenario) => void
  disabled?: boolean
  label?: string
}

export function ScenarioPicker({ value, onChange, disabled, label = 'Demo scenario' }: ScenarioPickerProps) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-foreground">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {SCENARIOS.map((s) => {
          const selected = value === s.value
          return (
            <label
              key={s.value}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60',
                selected ? s.active : 'hover:bg-muted/60',
              )}
            >
              <input
                type="radio"
                name="scenario"
                value={s.value}
                checked={selected}
                onChange={() => onChange(s.value)}
                className="sr-only"
              />
              <s.icon className={cn('mt-0.5 size-4 shrink-0', !selected && 'text-muted-foreground')} aria-hidden="true" />
              <span className="flex flex-col">
                <span className={cn('text-sm font-medium', !selected && 'text-foreground')}>{s.label}</span>
                <span className="text-xs text-muted-foreground">{s.description}</span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
