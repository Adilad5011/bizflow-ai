'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createSeedState } from '@/lib/mock-data'
import { reducer, type Action, type DemoState } from '@/lib/reducer'
import type { ApprovalStatus, Scenario, Task, View } from '@/lib/types'
import { approvalFromTask, classifyRequest, computeOutcome, pickOrder, planSteps, titleFromRequest } from '@/lib/workflow'

interface DemoStore {
  state: DemoState
  view: View
  selectedTaskId: string | null
  navigate: (view: View, taskId?: string) => void
  createTask: (request: string, scenario: Scenario) => Task
  rerunTask: (taskId: string, scenario: Scenario) => void
  decideApproval: (approvalId: string, decision: Exclude<ApprovalStatus, 'pending'>, note: string) => void
  updateSettings: (patch: Partial<DemoState['settings']>) => void
  resetDemo: () => void
}

const DemoContext = createContext<DemoStore | null>(null)

const STEP_DELAY = { normal: 1100, fast: 450 }

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createSeedState)
  const [view, setView] = useState<View>('dashboard')
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>[]>())
  const settingsRef = useRef(state.settings)
  useEffect(() => {
    settingsRef.current = state.settings
  }, [state.settings])

  const clearTimers = useCallback((taskId: string) => {
    timers.current.get(taskId)?.forEach(clearTimeout)
    timers.current.delete(taskId)
  }, [])

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((list) => list.forEach(clearTimeout))
  }, [])

  /** Simulates the workflow by revealing each pre-computed step outcome on a timer. */
  const execute = useCallback(
    (task: Task) => {
      clearTimers(task.id)
      const { speed, approvalThreshold } = settingsRef.current
      const delay = STEP_DELAY[speed]
      const outcome = computeOutcome(task, approvalThreshold)
      const handles: ReturnType<typeof setTimeout>[] = []
      const schedule = (ms: number, fn: () => void) => handles.push(setTimeout(fn, ms))
      const emit = (a: Action) => dispatch(a)

      const lastIndex = outcome.steps.reduce((acc, s, i) => (s ? i : acc), -1)

      outcome.steps.forEach((stepOutcome, index) => {
        if (!stepOutcome) {
          schedule((lastIndex + 1) * delay, () =>
            emit({ type: 'UPDATE_STEP', taskId: task.id, index, patch: { output: 'Not executed — workflow stopped at an earlier step.' } }),
          )
          return
        }
        schedule(index * delay, () => emit({ type: 'UPDATE_STEP', taskId: task.id, index, patch: { status: 'running' } }))
        schedule((index + 1) * delay, () => {
          emit({ type: 'UPDATE_STEP', taskId: task.id, index, patch: { status: stepOutcome.status, output: stepOutcome.output } })
          emit({
            type: 'ADD_AUDIT',
            entry: { taskId: task.id, timestamp: new Date().toISOString(), step: task.steps[index].name, ...stepOutcome.audit },
          })
        })
      })

      schedule((lastIndex + 1) * delay + 50, () => {
        emit({ type: 'UPDATE_TASK', taskId: task.id, patch: { status: outcome.finalStatus, result: outcome.result } })
        if (outcome.requiresApproval) {
          emit({ type: 'ADD_APPROVAL', approval: approvalFromTask(task, approvalThreshold, new Date().toISOString()) })
        }
        timers.current.delete(task.id)
      })

      timers.current.set(task.id, handles)
    },
    [clearTimers],
  )

  const navigate = useCallback((next: View, taskId?: string) => {
    if (taskId) setSelectedTaskId(taskId)
    setView(next)
  }, [])

  const createTask = useCallback(
    (request: string, scenario: Scenario) => {
      const classification = classifyRequest(request)
      const task: Task = {
        id: `TSK-${state.nextTaskNumber}`,
        title: titleFromRequest(request, classification.category),
        request,
        classification,
        scenario,
        status: 'running',
        createdAt: new Date().toISOString(),
        order: pickOrder(state.nextTaskNumber, scenario, settingsRef.current.approvalThreshold),
        steps: planSteps(classification),
      }
      dispatch({ type: 'ADD_TASK', task })
      dispatch({
        type: 'ADD_AUDIT',
        entry: { taskId: task.id, timestamp: task.createdAt, step: 'Task Created', action: `Demo task created (scenario: ${scenario})`, result: 'Info', verification: 'Not Required', approval: 'N/A' },
      })
      setSelectedTaskId(task.id)
      execute(task)
      return task
    },
    [execute, state.nextTaskNumber],
  )

  const rerunTask = useCallback(
    (taskId: string, scenario: Scenario) => {
      const existing = state.tasks.find((t) => t.id === taskId)
      if (!existing) return
      const taskNum = parseInt(existing.id.replace(/\D/g, ''), 10) || 0
      const order =
        scenario === 'approval' && existing.order.amount <= settingsRef.current.approvalThreshold
          ? pickOrder(taskNum, 'approval', settingsRef.current.approvalThreshold)
          : existing.order
      const task: Task = {
        ...existing,
        scenario,
        order,
        status: 'running',
        result: undefined,
        steps: planSteps(existing.classification),
      }
      dispatch({ type: 'UPDATE_TASK', taskId, patch: task })
      const now = new Date().toISOString()
      dispatch({ type: 'REMOVE_PENDING_APPROVAL', taskId, at: now })
      dispatch({
        type: 'ADD_AUDIT',
        entry: { taskId, timestamp: now, step: 'Workflow Re-run', action: `Re-ran workflow (scenario: ${scenario})`, result: 'Info', verification: 'Not Required', approval: 'N/A' },
      })
      execute(task)
    },
    [execute, state.tasks],
  )

  const decideApproval = useCallback<DemoStore['decideApproval']>((approvalId, decision, note) => {
    dispatch({ type: 'DECIDE_APPROVAL', approvalId, decision, note: note.trim(), at: new Date().toISOString() })
  }, [])

  const updateSettings = useCallback<DemoStore['updateSettings']>((patch) => dispatch({ type: 'SET_SETTINGS', patch }), [])

  const resetDemo = useCallback(() => {
    timers.current.forEach((list) => list.forEach(clearTimeout))
    timers.current.clear()
    dispatch({ type: 'RESET', state: createSeedState() })
    setSelectedTaskId(null)
  }, [])

  const value = useMemo(
    () => ({ state, view, selectedTaskId, navigate, createTask, rerunTask, decideApproval, updateSettings, resetDemo }),
    [state, view, selectedTaskId, navigate, createTask, rerunTask, decideApproval, updateSettings, resetDemo],
  )

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo() {
  const ctx = useContext(DemoContext)
  if (!ctx) throw new Error('useDemo must be used inside <DemoProvider>')
  return ctx
}
