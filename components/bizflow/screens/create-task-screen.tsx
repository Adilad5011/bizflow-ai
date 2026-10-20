'use client'

import { useState } from 'react'
import { AlertCircle, ArrowRight, Loader2, Play, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { classifyRequest, suggestScenario } from '@/lib/workflow'
import type { Scenario } from '@/lib/types'
import { useDemo } from '../demo-store'
import { ScenarioPicker } from '../scenario-picker'
import { SimulatedTag, StatusBadge } from '../status-badge'
import { WorkflowTimeline } from '../workflow-timeline'

const DEFAULT_REQUEST = 'My order arrived damaged. Please help resolve the complaint.'

const EXAMPLES = [
  { label: 'Damaged item', text: DEFAULT_REQUEST },
  { label: 'Refund request', text: 'The chair I bought is defective. I would like a full refund please.' },
  { label: 'Shipping delay', text: "My package hasn't arrived and tracking shows no update for 5 days." },
  { label: 'Billing', text: 'I think I was charged twice for my last order. Can you check?' },
]

const MIN_LENGTH = 10

export function CreateTaskScreen() {
  const { state, createTask, navigate } = useDemo()
  const [request, setRequest] = useState(DEFAULT_REQUEST)
  const [scenario, setScenario] = useState<Scenario>('success')
  const [error, setError] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [taskId, setTaskId] = useState<string | null>(null)

  const task = taskId ? state.tasks.find((t) => t.id === taskId) : undefined
  const isRunning = task?.status === 'running'

  function handleExample(text: string) {
    setRequest(text)
    setError(null)
    setScenario(suggestScenario(classifyRequest(text).category))
  }

  function handleRun(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = request.trim()
    if (!trimmed) {
      setError('Please describe the customer request so the agent knows what to do.')
      return
    }
    if (trimmed.length < MIN_LENGTH) {
      setError(`Add a bit more detail — at least ${MIN_LENGTH} characters help the classifier pick the right workflow.`)
      return
    }
    setError(null)
    setAnalyzing(true)
    setTaskId(null)
    setTimeout(() => {
      const created = createTask(trimmed, scenario)
      setTaskId(created.id)
      setAnalyzing(false)
    }, 700)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Describe the business request</CardTitle>
          <CardDescription>
            Write it the way a customer or teammate would. The agent will classify it and plan a structured workflow.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="request">Natural-language request</Label>
              <Textarea
                id="request"
                value={request}
                onChange={(e) => {
                  setRequest(e.target.value)
                  if (error) setError(null)
                }}
                rows={6}
                placeholder="e.g. My order arrived damaged. Please help resolve the complaint."
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'request-error' : 'request-hint'}
                className="min-h-36 resize-y text-base leading-relaxed md:text-sm"
                disabled={analyzing}
              />
              {error ? (
                <p id="request-error" role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
                  <AlertCircle className="size-4" aria-hidden="true" />
                  {error}
                </p>
              ) : (
                <p id="request-hint" className="text-xs text-muted-foreground">
                  {request.trim().length} characters · Try an example below
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => handleExample(ex.text)}
                    disabled={analyzing}
                    className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <ScenarioPicker value={scenario} onChange={setScenario} disabled={analyzing} />

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" className="h-10 px-5" disabled={analyzing}>
                {analyzing ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Play data-icon="inline-start" />}
                {analyzing ? 'Analyzing request…' : 'Run Workflow'}
              </Button>
              <p className="text-xs text-muted-foreground">Runs a simulated workflow. No real actions are taken.</p>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2" aria-live="polite">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Agent plan</CardTitle>
            <SimulatedTag />
          </div>
          <CardDescription>Detected category and the planned workflow steps.</CardDescription>
        </CardHeader>
        <CardContent>
          {analyzing && (
            <div className="flex flex-col gap-3" aria-busy="true">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Classifying request…
              </p>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          )}

          {!analyzing && !task && (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-4 py-10 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Sparkles className="size-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-foreground">No plan yet</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Click Run Workflow to classify the request and generate a step-by-step plan.
              </p>
            </div>
          )}

          {!analyzing && task && (
            <div className="flex flex-col gap-5">
              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-sm">
                <div className="col-span-2">
                  <dt className="text-xs text-muted-foreground">Detected category</dt>
                  <dd className="font-semibold text-foreground">{task.classification.category}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Confidence</dt>
                  <dd className="font-medium tabular-nums text-foreground">{Math.round(task.classification.confidence * 100)}%</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Priority</dt>
                  <dd className="font-medium text-foreground">{task.classification.priority}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Task ID</dt>
                  <dd className="font-mono text-xs text-foreground">{task.id}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Status</dt>
                  <dd>
                    <StatusBadge status={task.status} />
                  </dd>
                </div>
              </dl>

              <WorkflowTimeline steps={task.steps} compact />

              <Button
                variant={isRunning ? 'outline' : 'default'}
                className="h-10"
                onClick={() => navigate('tasks', task.id)}
              >
                {isRunning ? 'Watch live execution' : 'View execution details'}
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
