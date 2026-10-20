'use client'

import { useState } from 'react'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useDemo } from '../demo-store'

const THRESHOLDS = [25, 50, 100].map((v) => ({ value: String(v), label: `$${v}` }))

export function SettingsScreen() {
  const { state, updateSettings, resetDemo } = useDemo()
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetDone, setResetDone] = useState(false)

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Simulation</CardTitle>
          <CardDescription>Tune the demo for your presentation. Changes apply to the next workflow run.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Execution speed</legend>
            <p className="text-xs text-muted-foreground">How quickly each simulated step completes.</p>
            <div className="mt-3 inline-flex rounded-lg border border-border p-1">
              {(['normal', 'fast'] as const).map((s) => (
                <label
                  key={s}
                  className={cn(
                    'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                    state.settings.speed === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <input
                    type="radio"
                    name="speed"
                    value={s}
                    checked={state.settings.speed === s}
                    onChange={() => updateSettings({ speed: s })}
                    className="sr-only"
                  />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1">
            <p id="threshold-label" className="text-sm font-medium text-foreground">
              Refund auto-approval limit
            </p>
            <p className="text-xs text-muted-foreground">
              Proposed refunds above this amount are routed to human approval.
            </p>
            <Select
              value={String(state.settings.approvalThreshold)}
              onValueChange={(v) => v && updateSettings({ approvalThreshold: Number(v) })}
              items={THRESHOLDS}
            >
              <SelectTrigger className="mt-2 h-10! w-40" aria-labelledby="threshold-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {THRESHOLDS.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
          <CardDescription>This prototype runs entirely on mock data. No external services are connected.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {['Order system', 'Helpdesk / ticketing', 'Email delivery', 'Payments & refunds'].map((name) => (
              <li key={name} className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="text-foreground">{name}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Simulated</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reset demo</CardTitle>
          <CardDescription>Restore all tasks, approvals, and audit logs to the original sample data.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => setConfirmReset(true)}>
            <RotateCcw data-icon="inline-start" />
            Reset demo data
          </Button>
          {resetDone && (
            <p role="status" className="flex items-center gap-1.5 text-sm text-success">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Demo data restored
            </p>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              Any tasks you created and approval decisions you made in this session will be cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={() => {
                resetDemo()
                setConfirmReset(false)
                setResetDone(true)
              }}
            >
              Reset data
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
