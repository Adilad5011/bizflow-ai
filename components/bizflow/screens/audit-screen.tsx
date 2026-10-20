'use client'

import { useMemo, useState } from 'react'
import { Search, SearchX, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatTimestamp } from '@/lib/format'
import type { ApprovalDecision, AuditResult } from '@/lib/types'
import { useDemo } from '../demo-store'
import { SimulatedTag, StatusBadge } from '../status-badge'

const RESULT_OPTIONS: { value: 'all' | AuditResult; label: string }[] = [
  { value: 'all', label: 'All results' },
  { value: 'Success', label: 'Success' },
  { value: 'Failed', label: 'Failed' },
  { value: 'Needs Review', label: 'Needs Review' },
  { value: 'Info', label: 'Info' },
]

const APPROVAL_OPTIONS: { value: 'all' | ApprovalDecision; label: string }[] = [
  { value: 'all', label: 'All approvals' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Approved', label: 'Approved' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'N/A', label: 'Not applicable' },
]

export function AuditScreen() {
  const { state, navigate } = useDemo()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<string>('all')
  const [approval, setApproval] = useState<string>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.audit.filter((e) => {
      if (result !== 'all' && e.result !== result) return false
      if (approval !== 'all' && e.approval !== approval) return false
      if (!q) return true
      return [e.taskId, e.step, e.action, e.id].some((v) => v.toLowerCase().includes(q))
    })
  }, [state.audit, query, result, approval])

  const hasFilters = query !== '' || result !== 'all' || approval !== 'all'

  function clearFilters() {
    setQuery('')
    setResult('all')
    setApproval('all')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by task ID, step, or action…"
            aria-label="Search audit logs"
            className="h-10 bg-card pl-9"
          />
        </div>
        <div className="flex gap-3">
          <Select value={result} onValueChange={(v) => setResult(v ?? 'all')} items={RESULT_OPTIONS}>
            <SelectTrigger className="h-10! w-full bg-card md:w-44" aria-label="Filter by result">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RESULT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={approval} onValueChange={(v) => setApproval(v ?? 'all')} items={APPROVAL_OPTIONS}>
            <SelectTrigger className="h-10! w-full bg-card md:w-44" aria-label="Filter by approval decision">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {APPROVAL_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite">
          Showing <span className="font-medium text-foreground">{filtered.length}</span> of {state.audit.length} entries
        </p>
        <div className="flex items-center gap-2">
          <SimulatedTag>Demo audit data</SimulatedTag>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X data-icon="inline-start" />
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
              <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-medium text-foreground">No matching log entries</p>
              <p className="text-sm text-muted-foreground">Try a different search term or clear the filters.</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="pl-4">Task ID</TableHead>
                  <TableHead>Timestamp (IST)</TableHead>
                  <TableHead>Workflow step</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead className="pr-4">Approval</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="pl-4">
                      <button
                        type="button"
                        onClick={() => navigate('tasks', e.taskId)}
                        className="font-mono text-xs text-primary underline-offset-2 hover:underline"
                      >
                        {e.taskId}
                      </button>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{formatTimestamp(e.timestamp)}</TableCell>
                    <TableCell className="text-sm font-medium whitespace-nowrap text-foreground">{e.step}</TableCell>
                    <TableCell className="min-w-64 max-w-md text-sm whitespace-normal text-muted-foreground">{e.action}</TableCell>
                    <TableCell>
                      <StatusBadge status={e.result} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={e.verification} showIcon={false} />
                    </TableCell>
                    <TableCell className="pr-4">
                      <StatusBadge status={e.approval} showIcon={false} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
