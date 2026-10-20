
'use client'

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useDemo } from '../demo-store'
import { StatusBadge } from '../status-badge'

export function DashboardScreen() {
  const { state, navigate } = useDemo()
  const { tasks, approvals } = state

  const pendingApprovals = approvals.filter(
    (approval) => approval.status === 'pending',
  )

  const stats = [
    {
      label: 'Total Tasks',
      value: tasks.length,
      icon: ListChecks,
      tone: 'text-blue-400 bg-blue-500/10 ring-blue-400/20',
    },
    {
      label: 'Completed',
      value: tasks.filter((task) => task.status === 'completed').length,
      icon: CheckCircle2,
      tone: 'text-emerald-400 bg-emerald-500/10 ring-emerald-400/20',
    },
    {
      label: 'Needs Review',
      value: tasks.filter((task) => task.status === 'needs_review').length,
      icon: AlertTriangle,
      tone: 'text-amber-400 bg-amber-500/10 ring-amber-400/20',
    },
    {
      label: 'Failed',
      value: tasks.filter((task) => task.status === 'failed').length,
      icon: XCircle,
      tone: 'text-rose-400 bg-rose-500/10 ring-rose-400/20',
    },
  ]

  return (
    <div className="flex flex-col gap-7">
      {/* Welcome section */}
      <section className="relative isolate overflow-hidden rounded-2xl border border-blue-400/20 bg-gradient-to-br from-blue-500/15 via-card to-card p-6 shadow-xl shadow-blue-950/10 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-blue-500/10 blur-3xl"
        />

        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300">
              <Sparkles className="size-3.5" aria-hidden="true" />
              AI WORKFLOW AGENT
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Demo environment
            </div>

            <h2 className="text-pretty text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              Turn customer requests into verified workflows.
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground md:text-base">
              Classify requests, execute structured workflow steps, verify
              outcomes, and keep sensitive actions under human control.
            </p>
          </div>

          <Button
            onClick={() => navigate('create')}
            className="h-11 shrink-0 gap-2 bg-blue-600 px-5 text-white shadow-lg shadow-blue-950/30 hover:bg-blue-500"
          >
            <Plus className="size-4" aria-hidden="true" />
            Create New Task
          </Button>
        </div>
      </section>

      {/* Task statistics */}
      <section aria-label="Task summary" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Workflow overview
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Summary of tasks in this demo environment
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {stats.map((stat) => (
            <Card
              key={stat.label}
              className="gap-0 border-border/80 bg-card/90 py-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/30 hover:shadow-lg hover:shadow-blue-950/10"
            >
              <CardContent className="flex items-center justify-between gap-3 px-4 md:px-5">
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                    {stat.value}
                  </p>
                </div>

                <div
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                    stat.tone,
                  )}
                >
                  <stat.icon className="size-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Activity and approvals */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="gap-0 overflow-hidden border-border/80 bg-card/90 lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/70 px-5 py-5 md:px-6">
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold">
                Recent activity
              </CardTitle>
              <CardDescription className="mt-1 leading-5">
                Latest tasks processed by the demo agent
              </CardDescription>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('tasks')}
              className="shrink-0 gap-1 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300"
            >
              View all
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </CardHeader>

          <CardContent className="px-0 py-0">
            {tasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <ListChecks className="mx-auto size-8 text-muted-foreground/60" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  No tasks yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create a task to see activity here.
                </p>
                <Button
                  onClick={() => navigate('create')}
                  className="mt-4 gap-2 bg-blue-600 text-white hover:bg-blue-500"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Create task
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/70 hover:bg-transparent">
                      <TableHead className="pl-5">Task</TableHead>
                      <TableHead>Task ID</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="pr-5 text-right">
                        Timestamp (IST)
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {tasks.slice(0, 7).map((task) => (
                      <TableRow
                        key={task.id}
                        className="cursor-pointer border-border/60 transition-colors hover:bg-blue-500/[0.04] focus-visible:bg-blue-500/[0.06]"
                        onClick={() => navigate('tasks', task.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            navigate('tasks', task.id)
                          }
                        }}
                        tabIndex={0}
                      >
                        <TableCell className="max-w-56 py-4 pl-5">
                          <p className="truncate font-medium text-foreground">
                            {task.title}
                          </p>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {task.classification.category}
                          </p>
                        </TableCell>

                        <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                          {task.id}
                        </TableCell>

                        <TableCell>
                          <StatusBadge status={task.status} />
                        </TableCell>

                        <TableCell className="whitespace-nowrap pr-5 text-right text-xs text-muted-foreground">
                          {formatShort(task.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right column */}
        <div className="flex flex-col gap-5">
          <Card className="gap-0 border-border/80 bg-card/90">
            <CardHeader className="border-b border-border/70 px-5 py-5">
              <div className="flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Needs your attention
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Human approval queue
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-3 p-5">
              {pendingApprovals.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-center">
                  <CheckCircle2 className="mx-auto size-7 text-emerald-400" />
                  <p className="mt-2 text-sm font-medium text-foreground">
                    All caught up
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    No pending approvals in this demo.
                  </p>
                </div>
              ) : (
                pendingApprovals.slice(0, 3).map((approval) => (
                  <button
                    key={approval.id}
                    type="button"
                    onClick={() => navigate('approvals')}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-500/[0.04] p-3 text-left transition-colors hover:border-amber-400/40 hover:bg-amber-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        Refund approval
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {approval.taskId}
                      </p>
                    </div>
                    <StatusBadge
                      status={approval.risk}
                      label={`${approval.risk} risk`}
                    />
                  </button>
                ))
              )}

              {pendingApprovals.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => navigate('approvals')}
                  className="mt-1 w-full border-border hover:border-blue-400/40 hover:bg-blue-500/5"
                >
                  Review approvals
                  <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 border-border/80 bg-card/90">
            <CardHeader className="px-5 pb-3 pt-5">
              <CardTitle className="text-base">Demo walkthrough</CardTitle>
              <CardDescription>
                Suggested 3-minute presentation flow
              </CardDescription>
            </CardHeader>

            <CardContent className="px-5 pb-5">
              <ol className="flex flex-col gap-4">
                {[
                  'Create a natural-language task',
                  'Inspect workflow execution and verification',
                  'Review a sensitive action for approval',
                  'Trace actions in the audit log',
                ].map((step, index) => (
                  <li key={step} className="flex items-start gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/10 text-xs font-semibold text-blue-300">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="pt-1 text-sm leading-5 text-muted-foreground">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Prototype environment · All task actions and integrations are simulated
      </p>
    </div>
  )
}
