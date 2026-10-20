import type { DemoState } from './reducer'
import { applyDecisionToTask } from './reducer'
import type { Approval, AuditEntry, Scenario, Task } from './types'
import {
  MOCK_ORDERS,
  approvalFromTask,
  classifyRequest,
  computeOutcome,
  planSteps,
  titleFromRequest,
} from './workflow'

const DEFAULT_THRESHOLD = 50

interface Seed {
  num: number
  request: string
  scenario: Scenario
  orderIndex: number
  createdAt: string
  decision?: 'approved' | 'rejected'
}

const SEEDS: Seed[] = [
  { num: 1008, request: 'I would like a refund for my office chair. The armrest broke after two days.', scenario: 'approval', orderIndex: 2, createdAt: '2026-10-20T09:42:10Z' },
  { num: 1007, request: 'My headphones arrived with a cracked case. Please help resolve this.', scenario: 'success', orderIndex: 0, createdAt: '2026-10-20T09:15:32Z' },
  { num: 1006, request: "Where is my coffee set? Tracking hasn't updated in a week.", scenario: 'failure', orderIndex: 1, createdAt: '2026-10-20T08:51:04Z' },
  { num: 1005, request: "Please refund my running jacket, it doesn't fit and I want my money back.", scenario: 'approval', orderIndex: 4, createdAt: '2026-10-20T08:20:47Z' },
  { num: 1004, request: 'I was charged twice for my desk lamp order. Can you check the billing?', scenario: 'success', orderIndex: 3, createdAt: '2026-10-19T17:33:19Z' },
  { num: 1003, request: 'The desk lamp I received flickers constantly. I want a refund.', scenario: 'approval', orderIndex: 3, createdAt: '2026-10-19T15:02:55Z', decision: 'approved' },
  { num: 1002, request: 'Do you offer gift wrapping for holiday orders?', scenario: 'success', orderIndex: 1, createdAt: '2026-10-19T11:47:08Z' },
  { num: 1001, request: 'My chair arrived damaged with a bent base. Please help.', scenario: 'failure', orderIndex: 2, createdAt: '2026-10-19T10:05:41Z' },
]

function offset(iso: string, seconds: number) {
  return new Date(new Date(iso).getTime() + seconds * 1000).toISOString()
}

export function createSeedState(): DemoState {
  const tasks: Task[] = []
  const approvals: Approval[] = []
  const audit: Omit<AuditEntry, 'id'>[] = []

  for (const seed of SEEDS) {
    const classification = classifyRequest(seed.request)
    const base: Task = {
      id: `TSK-${seed.num}`,
      title: titleFromRequest(seed.request, classification.category),
      request: seed.request,
      classification,
      scenario: seed.scenario,
      status: 'running',
      createdAt: seed.createdAt,
      order: MOCK_ORDERS[seed.orderIndex],
      steps: planSteps(classification),
    }
    const outcome = computeOutcome(base, DEFAULT_THRESHOLD)
    let task: Task = {
      ...base,
      status: outcome.finalStatus,
      result: outcome.result,
      steps: base.steps.map((s, i) => {
        const o = outcome.steps[i]
        return o ? { ...s, status: o.status, output: o.output } : { ...s, output: 'Not executed — workflow stopped at an earlier step.' }
      }),
    }

    outcome.steps.forEach((o, i) => {
      if (!o) return
      audit.push({
        taskId: task.id,
        timestamp: offset(seed.createdAt, (i + 1) * 2),
        step: task.steps[i].name,
        ...o.audit,
        approval: seed.decision && o.audit.approval === 'Pending' ? (seed.decision === 'approved' ? 'Approved' : 'Rejected') : o.audit.approval,
        verification: seed.decision && o.audit.verification === 'Pending' ? 'Verified' : o.audit.verification,
      })
    })

    if (outcome.requiresApproval) {
      const approval: Approval = approvalFromTask(task, DEFAULT_THRESHOLD, offset(seed.createdAt, 10))
      if (seed.decision) {
        const decidedAt = offset(seed.createdAt, 1800)
        approvals.push({ ...approval, status: seed.decision, decidedAt, reviewerNote: 'Verified defect photos provided by customer.' })
        task = applyDecisionToTask(task, seed.decision)
        audit.push({
          taskId: task.id,
          timestamp: decidedAt,
          step: 'Human Approval',
          action: `Reviewer approved refund of $${task.order.amount.toFixed(2)}`,
          result: 'Success',
          verification: 'Verified',
          approval: 'Approved',
        })
      } else {
        approvals.push(approval)
      }
    }

    tasks.push(task)
  }

  const sortedAudit = audit
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((e, i, arr) => ({ id: `LOG-${String(arr.length - i).padStart(4, '0')}`, ...e }))

  return {
    tasks,
    approvals,
    audit: sortedAudit,
    nextTaskNumber: 1009,
    auditSeq: sortedAudit.length + 1,
    settings: { speed: 'normal', approvalThreshold: DEFAULT_THRESHOLD },
  }
}
