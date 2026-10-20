'use client'

import { useSyncExternalStore } from 'react'
import { Clock } from 'lucide-react'
import { formatClock } from '@/lib/format'

const TICK_MS = 1000

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, TICK_MS)
  return () => clearInterval(id)
}

// Snapshot is minute-granular so React only re-renders when the displayed label changes.
const getSnapshot = () => Math.floor(Date.now() / 60_000)
const getServerSnapshot = () => null

export function LiveClock() {
  const minute = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  if (minute === null) return null

  const now = new Date(minute * 60_000)
  return (
    <p className="hidden items-center gap-1.5 text-xs text-muted-foreground tabular-nums md:flex" aria-live="off">
      <Clock className="size-3.5" aria-hidden="true" />
      <span className="sr-only">Current time: </span>
      <time dateTime={now.toISOString()}>{formatClock(now)}</time>
    </p>
  )
}
