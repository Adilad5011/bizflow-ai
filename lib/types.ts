export type View = 'dashboard' | 'create' | 'tasks' | 'approvals' | 'audit' | 'settings'

export type StepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'needs_review'
export type TaskStatus = 'running' | 'completed' | 'failed' | 'needs_review'
export type Scenario = 'success' | 'failure' | 'approval'

export type Category =
  | 'Damaged Item Complaint'
  | 'Refund Request'
  | 'Shipping Delay'
  | 'Billing Question'
  | 'General Inquiry'

export interface Classification {
  category: Category
  confidence: number
  priority: 'Low' | 'Medium' | 'High'
  intent: string
}

export interface MockOrder {
  id: string
  item: string
  amount: number
  deliveredOn: string
}

export interface WorkflowStep {
  key: 'request' | 'classify' | 'lookup' | 'draft' | 'verify'
  name: string
  description: string
  tool: string
  status: StepStatus
  output?: string
}

export interface TaskResult {
  headline: string
  summary: string
  details: string[]
  draftResponse?: string
  ticketId?: string
}

export interface Task {
  id: string
  title: string
  request: string
  classification: Classification
  scenario: Scenario
  status: TaskStatus
  createdAt: string
  order: MockOrder
  steps: WorkflowStep[]
  result?: TaskResult
}

export type RiskLevel = 'Low' | 'Medium' | 'High'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface Approval {
  id: string
  taskId: string
  customerRequest: string
  proposedAction: string
  amount: number
  reason: string
  risk: RiskLevel
  status: ApprovalStatus
  createdAt: string
  decidedAt?: string
  reviewerNote?: string
}

export type AuditResult = 'Success' | 'Failed' | 'Needs Review' | 'Info'
export type VerificationStatus = 'Verified' | 'Failed' | 'Pending' | 'Not Required'
export type ApprovalDecision = 'N/A' | 'Pending' | 'Approved' | 'Rejected'

export interface AuditEntry {
  id: string
  taskId: string
  timestamp: string
  step: string
  action: string
  result: AuditResult
  verification: VerificationStatus
  approval: ApprovalDecision
}

export interface Settings {
  speed: 'normal' | 'fast'
  approvalThreshold: number
}
