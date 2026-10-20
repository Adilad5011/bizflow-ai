'use client'

import { useState } from 'react'
import { ClipboardCheck, LayoutDashboard, ListChecks, Menu, Plus, ScrollText, Settings, Workflow } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import type { View } from '@/lib/types'
import { useDemo } from './demo-store'
import { LiveClock } from './live-clock'

const NAV: { view: View; label: string; icon: typeof LayoutDashboard }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'tasks', label: 'Tasks', icon: ListChecks },
  { view: 'approvals', label: 'Approvals', icon: ClipboardCheck },
  { view: 'audit', label: 'Audit Logs', icon: ScrollText },
  { view: 'settings', label: 'Settings', icon: Settings },
]

const TITLES: Record<View, string> = {
  dashboard: 'Dashboard',
  create: 'Create Task',
  tasks: 'Task Execution',
  approvals: 'Human Approval',
  audit: 'Audit Logs',
  settings: 'Settings',
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <div className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
        <Workflow className="size-5" aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-sidebar-accent-foreground">BizFlow AI</p>
        <p className="text-xs text-sidebar-foreground/70">Workflow Agent</p>
      </div>
    </div>
  )
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { view, navigate, state } = useDemo()
  const pending = state.approvals.filter((a) => a.status === 'pending').length
  const activeView = view === 'create' ? 'tasks' : view

  return (
    <div className="flex h-full flex-col gap-6 bg-sidebar px-3 py-5 text-sidebar-foreground">
      <Brand />
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = activeView === item.view
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => {
                navigate(item.view)
                onNavigate?.()
              }}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                active
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
              )}
            >
              <item.icon className={cn('size-4', active && 'text-sidebar-primary')} aria-hidden="true" />
              <span className="flex-1 text-left">{item.label}</span>
              {item.view === 'approvals' && pending > 0 && (
                <span className="rounded-full bg-sidebar-primary px-1.5 text-xs font-semibold text-sidebar-primary-foreground">
                  {pending}
                  <span className="sr-only"> pending</span>
                </span>
              )}
            </button>
          )
        })}
      </nav>
      <div className="mt-auto rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-3 text-xs leading-relaxed">
        <p className="font-semibold text-sidebar-accent-foreground">Demo environment</p>
        <p className="mt-1 text-sidebar-foreground/80">
          All data and tool calls are simulated. No real emails, tickets, or refunds are created.
        </p>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { view, navigate } = useDemo()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarNav />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-none p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-8">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Menu />
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <h1 className="truncate text-lg font-semibold text-foreground">{TITLES[view]}</h1>
          <span className="hidden rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground sm:inline">
            Demo mode
          </span>
        </div>
        <LiveClock />
        {view !== 'create' && view !== 'dashboard' && (
          <Button onClick={() => navigate('create')} className="h-9 px-3">
            <Plus data-icon="inline-start" />
            <span className="hidden sm:inline">Create New Task</span>
            <span className="sm:hidden">New</span>
          </Button>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  )
}
