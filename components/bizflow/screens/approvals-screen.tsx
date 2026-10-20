'use client'

import { useState } from 'react'
import { Check, CheckCircle2, ClipboardCheck, ShieldAlert, X } from 'lucide-react'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrency, formatTimestamp } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Approval } from '@/lib/types'
import { useDemo } from '../demo-store'
import { SimulatedTag, StatusBadge } from '../status-badge'

type Decision = 'approved' | 'rejected'
type Filter = 'pending' | 'decided'

function ApprovalCard({ approval, onDecide }: { approval: Approval; onDecide: (a: Approval, d: Decision) => void }) {
  const { navigate } = useDemo()
  const pending = approval.status === 'pending'

  return (
    <Card className={cn(pending && 'ring-1 ring-warning/40')}>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="size-4 text-[oklch(0.5_0.13_60)]" aria-hidden="true" />
            <CardTitle className="text-base">Sensitive action: refund</CardTitle>
            <SimulatedTag />
          </div>
          <StatusBadge status={approval.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          <span className="font-mono">{approval.id}</span> · Task{' '}
          <button
            type="button"
            className="font-mono text-primary underline-offset-2 hover:underline"
            onClick={() => navigate('tasks', approval.taskId)}
          >
            {approval.taskId}
          </button>{' '}
          · Requested {formatTimestamp(approval.createdAt)}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Customer request</dt>
            <dd className="mt-1 rounded-lg border-l-4 border-primary bg-muted/60 px-3 py-2 text-sm italic text-foreground">
              &ldquo;{approval.customerRequest}&rdquo;
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Proposed action</dt>
            <dd className="mt-1 text-sm font-medium text-foreground">{approval.proposedAction}</dd>
          </div>
          <div className="flex gap-6">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Amount</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatCurrency(approval.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Risk level</dt>
              <dd className="mt-1.5">
                <StatusBadge status={approval.risk} label={`${approval.risk} risk`} />
              </dd>
            </div>
          </div>
          <div className="md:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Reason for review</dt>
            <dd className="mt-1 text-sm leading-relaxed text-foreground">{approval.reason}</dd>
          </div>
        </dl>

        {pending ? (
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button className="h-9 bg-success text-white hover:bg-success/90" onClick={() => onDecide(approval, 'approved')}>
              <Check data-icon="inline-start" />
              Approve
            </Button>
            <Button variant="destructive" className="h-9" onClick={() => onDecide(approval, 'rejected')}>
              <X data-icon="inline-start" />
              Reject
            </Button>
          </div>
        ) : (
          <p className="border-t border-border pt-4 text-sm text-muted-foreground">
            {approval.status === 'approved' ? 'Approved' : 'Rejected'} {approval.decidedAt && formatTimestamp(approval.decidedAt)}
            {approval.reviewerNote && <> · Note: &ldquo;{approval.reviewerNote}&rdquo;</>}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function ApprovalsScreen() {
  const { state, decideApproval, navigate } = useDemo()
  const [filter, setFilter] = useState<Filter>('pending')
  const [pendingDecision, setPendingDecision] = useState<{ approval: Approval; decision: Decision } | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [note, setNote] = useState('')
  const [confirmation, setConfirmation] = useState<string | null>(null)

  const pendingCount = state.approvals.filter((a) => a.status === 'pending').length
  const list = state.approvals.filter((a) => (filter === 'pending' ? a.status === 'pending' : a.status !== 'pending'))

  function openConfirm(approval: Approval, decision: Decision) {
    setNote('')
    setPendingDecision({ approval, decision })
    setDialogOpen(true)
  }

  function confirm() {
    if (!pendingDecision) return
    const { approval, decision } = pendingDecision
    decideApproval(approval.id, decision, note)
    setConfirmation(
      `${approval.id} ${decision}. Task ${approval.taskId} and its audit entries were updated. No real refund was issued.`,
    )
    setDialogOpen(false)
  }

  const isApprove = pendingDecision?.decision === 'approved'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Refunds and other sensitive actions are never executed automatically. A reviewer must confirm each decision.
          Approvals here are simulated and only update the demo state.
        </p>
        <div role="tablist" aria-label="Filter approvals" className="inline-flex shrink-0 rounded-lg border border-border bg-card p-1">
          {(['pending', 'decided'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              type="button"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f}
              {f === 'pending' && ` (${pendingCount})`}
            </button>
          ))}
        </div>
      </div>

      {confirmation && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-success/30 bg-success/5 px-4 py-3 text-sm text-foreground"
        >
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            {confirmation}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('audit')}>
              View audit log
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => setConfirmation(null)}>
              <X />
            </Button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-14 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <ClipboardCheck className="size-5" aria-hidden="true" />
          </div>
          <p className="font-medium text-foreground">
            {filter === 'pending' ? 'No approvals waiting' : 'No decisions recorded yet'}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {filter === 'pending'
              ? 'Run a task with the "Needs Human Approval" scenario to generate a new refund request.'
              : 'Approved and rejected requests will appear here.'}
          </p>
          {filter === 'pending' && <Button onClick={() => navigate('create')}>Create New Task</Button>}
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((a) => (
            <ApprovalCard key={a.id} approval={a} onDecide={openConfirm} />
          ))}
        </div>
      )}

      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialogContent className="data-[size=default]:sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{isApprove ? 'Approve this refund?' : 'Reject this refund?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDecision &&
                `${isApprove ? 'Approving' : 'Rejecting'} the ${formatCurrency(pendingDecision.approval.amount)} refund for ${pendingDecision.approval.taskId} will update the demo task and audit log. This is a simulation — no real refund will be issued.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reviewer-note">Reviewer note (optional)</Label>
            <Textarea
              id="reviewer-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isApprove ? 'e.g. Photo evidence confirms damage' : 'e.g. Outside return window'}
              maxLength={140}
              rows={2}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              onClick={confirm}
              variant={isApprove ? 'default' : 'destructive'}
              className={cn(isApprove && 'bg-success text-white hover:bg-success/90')}
            >
              {isApprove ? 'Confirm approval' : 'Confirm rejection'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
