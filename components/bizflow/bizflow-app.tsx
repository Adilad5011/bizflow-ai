'use client'

import { AppShell } from './app-shell'
import { DemoProvider, useDemo } from './demo-store'
import { ApprovalsScreen } from './screens/approvals-screen'
import { AuditScreen } from './screens/audit-screen'
import { CreateTaskScreen } from './screens/create-task-screen'
import { DashboardScreen } from './screens/dashboard-screen'
import { SettingsScreen } from './screens/settings-screen'
import { TasksScreen } from './screens/tasks-screen'

function CurrentScreen() {
  const { view } = useDemo()
  switch (view) {
    case 'create':
      return <CreateTaskScreen />
    case 'tasks':
      return <TasksScreen />
    case 'approvals':
      return <ApprovalsScreen />
    case 'audit':
      return <AuditScreen />
    case 'settings':
      return <SettingsScreen />
    default:
      return <DashboardScreen />
  }
}

export function BizFlowApp() {
  return (
    <DemoProvider>
      <AppShell>
        <CurrentScreen />
      </AppShell>
    </DemoProvider>
  )
}
