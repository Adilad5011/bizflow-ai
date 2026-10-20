export const DISPLAY_TIME_ZONE = 'Asia/Kolkata'
export const DISPLAY_TIME_ZONE_LABEL = 'IST'

const baseOptions: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
  timeZone: DISPLAY_TIME_ZONE,
}

const shortFormatter = new Intl.DateTimeFormat('en-IN', baseOptions)
const preciseFormatter = new Intl.DateTimeFormat('en-IN', { ...baseOptions, second: '2-digit' })
const clockFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  ...baseOptions,
})

function buildLabel(formatter: Intl.DateTimeFormat, date: Date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]))
  const time = [parts.hour, parts.minute, parts.second].filter(Boolean).join(':')
  const dayPeriod = (parts.dayPeriod ?? '').toUpperCase()
  const weekday = parts.weekday ? `${parts.weekday}, ` : ''
  return `${weekday}${parts.day} ${parts.month}, ${time} ${dayPeriod} ${DISPLAY_TIME_ZONE_LABEL}`
}

/** e.g. "20 Oct, 05:39:12 PM IST" — used where step-level precision matters. */
export function formatTimestamp(iso: string) {
  return buildLabel(preciseFormatter, new Date(iso))
}

/** e.g. "20 Oct, 05:39 PM IST" */
export function formatShort(iso: string) {
  return buildLabel(shortFormatter, new Date(iso))
}

/** e.g. "Tue, 20 Oct, 05:39 PM IST" */
export function formatClock(date: Date) {
  return buildLabel(clockFormatter, date)
}

export function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}
