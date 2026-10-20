'use client'

import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, RotateCcw, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatShort, formatTimestamp } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Scenario, Task } from '@/lib/types'
import { useDemo } from '../demo-store'
import { ScenarioPicker } from '../scenario-picker'
import { SimulatedTag, StatusBadge } from '../status-badge'
import { WorkflowTimeline } from '../workflow-timeline'

function TaskList({ tasks, selectedId, onSelect }: { tasks: Task[]; selectedId: string; onSelect: (id: string) => void }) {
  return (
    <Card className="gap-0 py-0 lg:sticky lg:top-24">
      <CardHeader className="border-b border-border py-4">
        <CardTitle className="text-sm">All tasks ({tasks.length})</CardTitle>
      </CardHeader>
      <ul className="max-h-72 overflow-y-auto lg:max-h-[calc(100dvh-14rem)]">
        {tasks.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onSelect(t.id)}
              aria-current={t.id === selectedId ? 'true' : undefined}
              className={cn(
                'flex w-full flex-col gap-1 border-b border-border px-4 py-3 text-left transition-colors outline-none last:border-b-0 focus-visible:bg-muted',
                t.id === selectedId ? 'bg-accent/70' : 'hover:bg-muted/60',
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{t.id}</span>
                <StatusBadge status={t.status} />
              </span>
              <span className="truncate text-sm font-medium text-foreground">{t.title}</span>
              <span className="text-xs text-muted-foreground">{formatShort(t.createdAt)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

const RESULT_STYLES = {
  running: { icon: Loader2, box: 'border-primary/30 bg-primary/5', iconClass: 'text-primary animate-spin' },
  completed: { icon: CheckCircle2, box: 'border-success/30 bg-success/5', iconClass: 'text-success' },
  failed: { icon: XCircle, box: 'border-destructive/30 bg-destructive/5', iconClass: 'text-destructive' },
  needs_review: { icon: AlertTriangle, box: 'border-warning/40 bg-warning/10', iconClass: 'text-[oklch(0.5_0.13_60)]' },
}

function ResultPanel({ task }: { task: Task }) {
  const { navigate, state } = useDemo()
  const style = RESULT_STYLES[task.status]
  const pendingApproval = state.approvals.find((a) => a.taskId === task.id && a.status === 'pending')

  return (
    <section aria-live="polite" aria-labelledby="result-title" className={cn('rounded-xl border p-5', style.box)}>
      <div className="flex items-start gap-3">
        <style.icon className={cn('mt-0.5 size-5 shrink-0', style.iconClass)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="result-title" className="font-semibold text-foreground">
              {task.status === 'running' ? 'Workflow in progress…' : (task.result?.headline ?? 'Final result')}
            </h3>
            <SimulatedTag>Simulated result</SimulatedTag>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {task.status === 'running'
              ? 'The agent is executing each step and verifying its output. Results will appear here when finished.'
              : task.result?.summary}
          </p>
          {task.status !== 'running' && task.result && (
            <>
              <ul className="mt-3 flex flex-col gap-1.5 text-sm text-foreground">
                {task.result.details.map((d) => (
                  <li key={d} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-current opacity-50" aria-hidden="true" />
                    {d}
                  </li>
                ))}
              </ul>
              {task.result.draftResponse && (
                <div className="mt-4 rounded-lg border border-border bg-card p-3">
                  <p className="mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    Draft customer response
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">Not sent</span>
                  </p>
                  <p className="text-sm leading-relaxed text-foreground">{task.result.draftResponse}</p>
                </div>
              )}
              {pendingApproval && (
                <Button className="mt-4 h-9" onClick={() => navigate('approvals')}>
                  Review in Approvals
                  <ArrowRight data-icon="inline-end" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function TaskDetail({ task }: { task: Task }) {
  const { rerunTask } = useDemo()
  const [scenario, setScenario] = useState<Scenario>(task.scenario)
  const running = task.status === 'running'

  return (
    <div className="flex flex-col gap-6">
      <div
        role="note"
        className="flex items-start gap-2 rounded-lg border border-info/40 bg-info/5 px-4 py-3 text-sm text-[oklch(0.42_0.1_225)]"
      >
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          This execution is a simulation. Tool calls, order data, tickets, and responses are mock data — nothing is
          sent to customers or external systems.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-foreground">{task.id}</span>
              <StatusBadge status={task.status} />
            </div>
            <span className="text-xs text-muted-foreground">Created {formatTimestamp(task.createdAt)}</span>
          </div>
          <CardTitle className="text-lg">{task.title}</CardTitle>
          <CardDescription>
            {task.classification.category} · Priority {task.classification.priority} · Order {task.order.id} (
            {formatCurrency(task.order.amount)})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <blockquote className="rounded-lg border-l-4 border-primary bg-muted/60 px-4 py-3 text-sm italic text-foreground">
            &ldquo;{task.request}&rdquo;
          </blockquote>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Workflow timeline</CardTitle>
            <CardDescription>
              Customer Request → AI Classification → Order Lookup → Draft Response and Support Ticket → Result
              Verification
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WorkflowTimeline steps={task.steps} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6 xl:col-span-2">
          <ResultPanel task={task} />

          <Card>
            <CardHeader>
              <CardTitle>Try a demo scenario</CardTitle>
              <CardDescription>Re-run this task to see how each outcome is handled.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="[&_.grid]:sm:grid-cols-1">
                <ScenarioPicker value={scenario} onChange={setScenario} disabled={running} label="Scenario" />
              </div>
              <Button className="h-10" disabled={running} onClick={() => rerunTask(task.id, scenario)}>
                {running ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <RotateCcw data-icon="inline-start" />}
                {running ? 'Running…' : 'Re-run workflow'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export function TasksScreen() {
  const { state, selectedTaskId, navigate } = useDemo()
  const task = state.tasks.find((t) => t.id === selectedTaskId) ?? state.tasks[0]

  if (!task) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card py-16 text-center">
        <p className="font-medium text-foreground">No tasks yet</p>
        <Button onClick={() => navigate('create')}>Create New Task</Button>
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <TaskList tasks={state.tasks} selectedId={task.id} onSelect={(id) => navigate('tasks', id)} />
      <TaskDetail key={task.id} task={task} />
    </div>
  )
}
