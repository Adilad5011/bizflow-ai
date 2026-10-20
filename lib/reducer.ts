import type {
  Approval,
  ApprovalStatus,
  AuditEntry,
  Settings,
  Task,
  WorkflowStep,
} from './types'

export interface DemoState {
  tasks: Task[]
  approvals: Approval[]
  audit: AuditEntry[]
  nextTaskNumber: number
  auditSeq: number
  settings: Settings
}

export type NewAuditEntry = Omit<AuditEntry, 'id'>

export type Action =
  | { type: 'ADD_TASK'; task: Task }
  | { type: 'UPDATE_TASK'; taskId: string; patch: Partial<Task> }
  | { type: 'UPDATE_STEP'; taskId: string; index: number; patch: Partial<WorkflowStep> }
  | { type: 'ADD_AUDIT'; entry: NewAuditEntry }
  | { type: 'ADD_APPROVAL'; approval: Approval }
  | { type: 'REMOVE_PENDING_APPROVAL'; taskId: string; at: string }
  | { type: 'DECIDE_APPROVAL'; approvalId: string; decision: Exclude<ApprovalStatus, 'pending'>; note: string; at: string }
  | { type: 'SET_SETTINGS'; patch: Partial<Settings> }
  | { type: 'RESET'; state: DemoState }

export function applyDecisionToTask(
  task: Task,
  decision: Exclude<ApprovalStatus, 'pending'>,
): Task {
  const approved = decision === 'approved'
  const steps = task.steps.map((s) =>
    s.key === 'verify'
      ? {
          ...s,
          status: 'completed' as const,
          output: approved
            ? 'Reviewer approved the refund (simulated). Policy checks passed.'
            : 'Reviewer rejected the refund (simulated). Standard apology response will be used instead.',
        }
      : s,
  )
  const draftResponse = approved
    ? `Hi there, thank you for reaching out. We have reviewed order ${task.order.id} and confirmed your refund of $${task.order.amount.toFixed(2)} has been approved (simulated).`
    : `Hi there, thank you for reaching out. We have carefully reviewed your request regarding order ${task.order.id} (${task.order.item}). We are unable to approve a refund for this request under our return policy. Our support team is available to assist you with alternative solutions.`

  return {
    ...task,
    steps,
    status: 'completed',
    result: {
      ...(task.result ?? { details: [], summary: '', headline: '' }),
      headline: approved ? 'Refund approved by reviewer' : 'Refund rejected by reviewer',
      summary: approved
        ? 'The reviewer approved the proposed refund. This is a simulation — no real refund was issued.'
        : 'The reviewer rejected the proposed refund. The customer will receive a standard response instead. No refund was issued.',
      details: [
        `Simulated ticket ${task.result?.ticketId ?? ''} updated with the decision.`,
        'Decision recorded in the audit log.',
        'No real payment or email action was performed.',
      ],
      draftResponse,
    },
  }
}

export function reducer(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case 'ADD_TASK':
      return { ...state, tasks: [action.task, ...state.tasks], nextTaskNumber: state.nextTaskNumber + 1 }

    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.taskId ? { ...t, ...action.patch } : t)),
      }

    case 'UPDATE_STEP':
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.taskId
            ? { ...t, steps: t.steps.map((s, i) => (i === action.index ? { ...s, ...action.patch } : s)) }
            : t,
        ),
      }

    case 'ADD_AUDIT': {
      const id = `LOG-${String(state.auditSeq).padStart(4, '0')}`
      return { ...state, audit: [{ id, ...action.entry }, ...state.audit], auditSeq: state.auditSeq + 1 }
    }

    case 'ADD_APPROVAL': {
      const others = state.approvals.filter((a) => !(a.taskId === action.approval.taskId && a.status === 'pending'))
      const priorForTask = others.filter((a) => a.taskId === action.approval.taskId).length
      const approval = priorForTask > 0 ? { ...action.approval, id: `${action.approval.id}-${priorForTask + 1}` } : action.approval
      const entry: AuditEntry = {
        id: `LOG-${String(state.auditSeq).padStart(4, '0')}`,
        taskId: approval.taskId,
        timestamp: approval.createdAt,
        step: 'Human Approval',
        action: `Approval ${approval.id} requested: ${approval.proposedAction} (${approval.risk} risk)`,
        result: 'Needs Review',
        verification: 'Pending',
        approval: 'Pending',
      }
      return {
        ...state,
        approvals: [approval, ...others],
        audit: [entry, ...state.audit],
        auditSeq: state.auditSeq + 1,
      }
    }

    case 'REMOVE_PENDING_APPROVAL': {
      const withdrawn = state.approvals.filter((a) => a.taskId === action.taskId && a.status === 'pending')
      if (withdrawn.length === 0) return state
      const entries: AuditEntry[] = withdrawn.map((a, i) => ({
        id: `LOG-${String(state.auditSeq + i).padStart(4, '0')}`,
        taskId: a.taskId,
        timestamp: action.at,
        step: 'Human Approval',
        action: `Pending approval ${a.id} withdrawn because the workflow was re-run`,
        result: 'Info',
        verification: 'Not Required',
        approval: 'N/A',
      }))
      return {
        ...state,
        approvals: state.approvals.filter((a) => !withdrawn.includes(a)),
        audit: [...entries.reverse(), ...state.audit],
        auditSeq: state.auditSeq + withdrawn.length,
      }
    }

    case 'DECIDE_APPROVAL': {
      const approval = state.approvals.find((a) => a.id === action.approvalId)
      if (!approval || approval.status !== 'pending') return state
      const linkedTask = state.tasks.find((t) => t.id === approval.taskId)
      if (!linkedTask || linkedTask.status !== 'needs_review') return state
      const label: 'Approved' | 'Rejected' = action.decision === 'approved' ? 'Approved' : 'Rejected'
      const id = `LOG-${String(state.auditSeq).padStart(4, '0')}`
      const decisionEntry: AuditEntry = {
        id,
        taskId: approval.taskId,
        timestamp: action.at,
        step: 'Human Approval',
        action: `Reviewer ${label.toLowerCase()} refund of $${approval.amount.toFixed(2)}${action.note ? ` — "${action.note}"` : ''}`,
        result: action.decision === 'approved' ? 'Success' : 'Info',
        verification: 'Verified',
        approval: label,
      }
      return {
        ...state,
        auditSeq: state.auditSeq + 1,
        approvals: state.approvals.map((a) =>
          a.id === approval.id
            ? { ...a, status: action.decision, decidedAt: action.at, reviewerNote: action.note || undefined }
            : a,
        ),
        tasks: state.tasks.map((t) => (t.id === approval.taskId ? applyDecisionToTask(t, action.decision) : t)),
        audit: [
          decisionEntry,
          ...state.audit.map((e) =>
            e.taskId === approval.taskId && e.approval === 'Pending'
              ? { ...e, approval: label, verification: 'Verified' as const }
              : e,
          ),
        ],
      }
    }

    case 'SET_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } }

    case 'RESET':
      return action.state

    default:
      return state
  }
}
