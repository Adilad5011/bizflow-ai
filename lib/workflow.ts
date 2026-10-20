import type {
  AuditEntry,
  Category,
  Classification,
  MockOrder,
  RiskLevel,
  Scenario,
  StepStatus,
  Task,
  TaskResult,
  TaskStatus,
  WorkflowStep,
} from './types'

/**
 * Simulated workflow engine.
 * Everything here is deterministic mock logic — no model calls, no external tools.
 */

export const MOCK_ORDERS: MockOrder[] = [
  { id: 'ORD-48213', item: 'Wireless Noise-Cancelling Headphones', amount: 129.99, deliveredOn: 'Oct 17, 2026' },
  { id: 'ORD-47790', item: 'Ceramic Pour-Over Coffee Set', amount: 42.5, deliveredOn: 'Oct 14, 2026' },
  { id: 'ORD-47512', item: 'Ergonomic Office Chair', amount: 249.0, deliveredOn: 'Oct 11, 2026' },
  { id: 'ORD-46988', item: 'Smart LED Desk Lamp', amount: 64.0, deliveredOn: 'Oct 9, 2026' },
  { id: 'ORD-46301', item: 'Merino Wool Running Jacket', amount: 89.95, deliveredOn: 'Oct 6, 2026' },
]

const CATEGORY_RULES: { category: Category; keywords: string[]; intent: string }[] = [
  { category: 'Refund Request', keywords: ['refund', 'money back', 'reimburse', 'return'], intent: 'Customer is requesting a refund' },
  { category: 'Damaged Item Complaint', keywords: ['damaged', 'broken', 'cracked', 'defective', 'complaint'], intent: 'Customer received a damaged or defective item' },
  { category: 'Shipping Delay', keywords: ['late', 'delay', 'shipping', 'tracking', 'arrive', "hasn't", 'where is'], intent: 'Customer is asking about a delayed shipment' },
  { category: 'Billing Question', keywords: ['charge', 'charged', 'invoice', 'billing', 'payment', 'twice'], intent: 'Customer has a billing or payment question' },
]

export function classifyRequest(text: string): Classification {
  const normalized = text.toLowerCase()
  let best: (typeof CATEGORY_RULES)[number] | null = null
  let bestHits = 0

  for (const rule of CATEGORY_RULES) {
    const hits = rule.keywords.filter((k) => normalized.includes(k)).length
    if (hits > bestHits) {
      best = rule
      bestHits = hits
    }
  }

  if (!best) {
    return { category: 'General Inquiry', confidence: 0.71, priority: 'Low', intent: 'General customer question' }
  }

  const priority: Classification['priority'] =
    best.category === 'Damaged Item Complaint' || best.category === 'Refund Request'
      ? 'High'
      : best.category === 'Billing Question'
        ? 'Medium'
        : 'Low'

  return {
    category: best.category,
    confidence: Math.min(0.99, 0.86 + bestHits * 0.04),
    priority,
    intent: best.intent,
  }
}

export function suggestScenario(category: Category): Scenario {
  return category === 'Refund Request' ? 'approval' : 'success'
}

export function getRiskLevel(amount: number): RiskLevel {
  if (amount >= 200) return 'High'
  if (amount >= 75) return 'Medium'
  return 'Low'
}

export function titleFromRequest(text: string, category: Category): string {
  const map: Record<Category, string> = {
    'Damaged Item Complaint': 'Resolve damaged item complaint',
    'Refund Request': 'Process refund request',
    'Shipping Delay': 'Investigate shipping delay',
    'Billing Question': 'Answer billing question',
    'General Inquiry': 'Respond to customer inquiry',
  }
  return map[category] ?? text.slice(0, 48)
}

const DRAFT_ACTION: Record<Category, string> = {
  'Damaged Item Complaint': 'apology and replacement offer',
  'Refund Request': 'refund confirmation',
  'Shipping Delay': 'shipping status update',
  'Billing Question': 'billing clarification',
  'General Inquiry': 'helpful answer',
}

export function planSteps(classification: Classification): WorkflowStep[] {
  return [
    { key: 'request', name: 'Customer Request', tool: 'intake.parse_request', description: 'Parse the natural-language request and extract key details.', status: 'pending' },
    { key: 'classify', name: 'AI Classification', tool: 'classifier.predict', description: 'Detect intent, category, and priority of the request.', status: 'pending' },
    { key: 'lookup', name: 'Order Lookup', tool: 'orders.lookup', description: 'Retrieve the matching order record from the order system.', status: 'pending' },
    {
      key: 'draft',
      name: 'Draft Response and Support Ticket',
      tool: 'helpdesk.create_ticket',
      description: `Draft a ${DRAFT_ACTION[classification.category]} and open a support ticket.`,
      status: 'pending',
    },
    { key: 'verify', name: 'Result Verification', tool: 'verifier.check_policy', description: 'Check output against business rules before finalizing.', status: 'pending' },
  ]
}

export interface StepOutcome {
  status: StepStatus
  output: string
  audit: Pick<AuditEntry, 'action' | 'result' | 'verification' | 'approval'>
}

export interface ScenarioOutcome {
  steps: (StepOutcome | null)[]
  finalStatus: TaskStatus
  result: TaskResult
  requiresApproval: boolean
}

function ticketIdFor(task: Pick<Task, 'id'>) {
  return `SIM-TKT-${task.id.replace(/\D/g, '')}`
}

function draftFor(task: Pick<Task, 'order' | 'classification'>, withRefund: boolean) {
  const opener = 'Hi there, thank you for reaching out and we are sorry for the trouble.'
  if (withRefund) {
    return `${opener} We have reviewed order ${task.order.id} and are proposing a full refund of $${task.order.amount.toFixed(2)}. A team member will confirm once it has been approved.`
  }
  return `${opener} We located order ${task.order.id} (${task.order.item}) and have opened a support ticket. A replacement will be arranged and you will receive a prepaid return label.`
}

export function computeOutcome(
  task: Pick<Task, 'id' | 'scenario' | 'classification' | 'order'>,
  threshold: number,
): ScenarioOutcome {
  const { order, classification } = task
  const ticketId = ticketIdFor(task)
  const pct = Math.round(classification.confidence * 100)

  const intake: StepOutcome = {
    status: 'completed',
    output: 'Request received from web form. Customer and order references extracted.',
    audit: { action: 'Parsed customer request', result: 'Success', verification: 'Verified', approval: 'N/A' },
  }
  const classify: StepOutcome = {
    status: 'completed',
    output: `Classified as "${classification.category}" with ${pct}% confidence. Priority: ${classification.priority}.`,
    audit: { action: `Classified as ${classification.category} (${pct}%)`, result: 'Success', verification: 'Verified', approval: 'N/A' },
  }
  const lookupOk: StepOutcome = {
    status: 'completed',
    output: `Found ${order.id}: ${order.item}, $${order.amount.toFixed(2)}, delivered ${order.deliveredOn}.`,
    audit: { action: `Looked up order ${order.id}`, result: 'Success', verification: 'Verified', approval: 'N/A' },
  }

  if (task.scenario === 'failure') {
    return {
      steps: [
        intake,
        classify,
        {
          status: 'failed',
          output: 'orders.lookup returned 504 Gateway Timeout after 3 retries. Order record could not be verified.',
          audit: { action: 'Order lookup timed out (504)', result: 'Failed', verification: 'Failed', approval: 'N/A' },
        },
        null,
        null,
      ],
      finalStatus: 'failed',
      requiresApproval: false,
      result: {
        headline: 'Workflow failed at Order Lookup',
        summary: 'The order system did not respond, so no response was drafted and no ticket was created. The task has been stopped safely.',
        details: [
          'Steps 4 and 5 were not executed.',
          'Recommended: retry the workflow or route the request to a human agent.',
          'No customer-facing message was prepared.',
        ],
      },
    }
  }

  if (task.scenario === 'approval' && order.amount <= threshold) {
    return {
      steps: [
        intake,
        classify,
        lookupOk,
        {
          status: 'completed',
          output: `Drafted refund response and opened simulated ticket ${ticketId}. Proposed refund: $${order.amount.toFixed(2)}.`,
          audit: { action: `Drafted refund proposal, ticket ${ticketId}`, result: 'Success', verification: 'Verified', approval: 'N/A' },
        },
        {
          status: 'completed',
          output: `Proposed refund of $${order.amount.toFixed(2)} is within the $${threshold} auto-approval limit. No human review required (simulated).`,
          audit: { action: `Refund $${order.amount.toFixed(2)} within auto-approval limit`, result: 'Success', verification: 'Verified', approval: 'N/A' },
        },
      ],
      finalStatus: 'completed',
      requiresApproval: false,
      result: {
        headline: 'Refund auto-approved within limit',
        summary: `The proposed refund of $${order.amount.toFixed(2)} is at or below the $${threshold} auto-approval limit, so no reviewer was needed. This is a simulation — no real refund was issued.`,
        details: [
          `Simulated ticket ${ticketId} created.`,
          'Policy check passed: amount within auto-approval limit.',
          'No real payment or email action was performed.',
        ],
        draftResponse: draftFor(task, true),
        ticketId,
      },
    }
  }

  if (task.scenario === 'approval') {
    return {
      steps: [
        intake,
        classify,
        lookupOk,
        {
          status: 'completed',
          output: `Drafted refund response and opened simulated ticket ${ticketId}. Proposed refund: $${order.amount.toFixed(2)}.`,
          audit: { action: `Drafted refund proposal, ticket ${ticketId}`, result: 'Success', verification: 'Verified', approval: 'N/A' },
        },
        {
          status: 'needs_review',
          output: `Proposed refund of $${order.amount.toFixed(2)} exceeds the $${threshold} auto-approval limit. Sent to human approval.`,
          audit: { action: `Refund $${order.amount.toFixed(2)} flagged for approval`, result: 'Needs Review', verification: 'Pending', approval: 'Pending' },
        },
      ],
      finalStatus: 'needs_review',
      requiresApproval: true,
      result: {
        headline: 'Waiting for human approval',
        summary: `A refund of $${order.amount.toFixed(2)} was proposed. Sensitive actions are never finalized automatically — a reviewer must approve or reject it.`,
        details: [
          `Simulated ticket ${ticketId} is on hold.`,
          'Draft response is prepared but has not been sent.',
          'Open the Approvals screen to make a decision.',
        ],
        draftResponse: draftFor(task, true),
        ticketId,
      },
    }
  }

  return {
    steps: [
      intake,
      classify,
      lookupOk,
      {
        status: 'completed',
        output: `Drafted ${DRAFT_ACTION[classification.category]} and opened simulated ticket ${ticketId}.`,
        audit: { action: `Drafted response, created ticket ${ticketId}`, result: 'Success', verification: 'Verified', approval: 'N/A' },
      },
      {
        status: 'completed',
        output: 'All checks passed: order matched, policy compliant, tone appropriate, ticket fields complete.',
        audit: { action: 'Verified output against policy', result: 'Success', verification: 'Verified', approval: 'N/A' },
      },
    ],
    finalStatus: 'completed',
    requiresApproval: false,
    result: {
      headline: 'Workflow completed successfully',
      summary: 'The request was resolved end-to-end. A draft response and a simulated support ticket are ready for an agent to review.',
      details: [
        `Simulated ticket ${ticketId} created.`,
        'All 5 verification checks passed.',
        'Draft response prepared — not sent to the customer.',
      ],
      draftResponse: draftFor(task, false),
      ticketId,
    },
  }
}

/**
 * The "Needs Human Approval" scenario should demonstrate a genuine review, so prefer
 * an order whose refund exceeds the current auto-approval limit.
 */
export function pickOrder(taskNumber: number, scenario: Scenario, threshold: number): MockOrder {
  const start = taskNumber % MOCK_ORDERS.length
  if (scenario !== 'approval') return MOCK_ORDERS[start]
  for (let i = 0; i < MOCK_ORDERS.length; i++) {
    const order = MOCK_ORDERS[(start + i) % MOCK_ORDERS.length]
    if (order.amount > threshold) return order
  }
  return MOCK_ORDERS[start]
}

export function approvalFromTask(task: Task, threshold: number, createdAt: string) {
  return {
    id: `APR-${task.id.replace(/\D/g, '')}`,
    taskId: task.id,
    customerRequest: task.request,
    proposedAction: `Issue full refund of $${task.order.amount.toFixed(2)} for ${task.order.id}`,
    amount: task.order.amount,
    reason: `${task.classification.intent}. Order verified, but the amount exceeds the $${threshold} auto-approval limit.`,
    risk: getRiskLevel(task.order.amount),
    status: 'pending' as const,
    createdAt,
  }
}
