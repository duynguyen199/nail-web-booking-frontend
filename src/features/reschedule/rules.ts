export const DELAY_PRESETS = [10, 15, 30, 45, 60] as const
export const DELAY_WAIVER_MINUTES = 10
export const MAX_DELAY_MINUTES = 12 * 60

export const REQUEST_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN', 'SUPERSEDED'] as const

export type RequestStatus = (typeof REQUEST_STATUSES)[number]

const CLOSED_VISIT = new Set(['CHECKED_IN', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'DENIED', 'RESCHEDULED', 'PENDING'])

export function visitStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    DENIED: 'Denied',
    CANCELLED: 'Cancelled',
    COMPLETED: 'Completed',
    NO_SHOW: 'No show',
    CHECKED_IN: 'Checked in',
    RESCHEDULED: 'Rescheduled',
  }
  return labels[status] ?? status
}

export function requestStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Waiting for the client',
    ACCEPTED: 'Accepted',
    DECLINED: 'Declined',
    EXPIRED: 'Expired',
    WITHDRAWN: 'Withdrawn',
    SUPERSEDED: 'Superseded',
  }
  return labels[status] ?? status
}

export function countdown(expiresAt: string, now: number): { expired: boolean; label: string } {
  const end = Date.parse(expiresAt)
  if (Number.isNaN(end) || end <= now) return { expired: true, label: 'Expired' }
  const totalMinutes = Math.floor((end - now) / 60_000)
  if (totalMinutes <= 0) return { expired: false, label: 'less than a minute remaining' }
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`)
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`)
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`)
  return { expired: false, label: `${parts.join(', ')} remaining` }
}

export function acceptanceState(input: {
  requestStatus: string
  appointmentStatus: string
  proposedStartAt: string
  expiresAt: string
  delayMinutes: number
  originalEndAt: string
  now: number
}): { open: boolean; reason: string | null } {
  if (input.requestStatus !== 'PENDING') {
    return { open: false, reason: requestStatusLabel(input.requestStatus) }
  }
  if (CLOSED_VISIT.has(input.appointmentStatus) || input.appointmentStatus !== 'CONFIRMED') {
    return { open: false, reason: 'This visit can no longer be moved' }
  }
  const proposed = Date.parse(input.proposedStartAt)
  const expires = Date.parse(input.expiresAt)
  const originalEnd = Date.parse(input.originalEndAt)
  if (Number.isNaN(proposed) || proposed <= input.now) {
    return { open: false, reason: 'The proposed start has arrived' }
  }
  if (Number.isNaN(expires) || expires <= input.now) {
    return { open: false, reason: 'This proposal has expired' }
  }
  if (input.delayMinutes <= 0 && !Number.isNaN(originalEnd) && originalEnd <= input.now) {
    return { open: false, reason: 'This appointment has already ended' }
  }
  return { open: true, reason: null }
}

export function waiverMessage(input: {
  delayMinutes: number
  requestStatus: string
  expiresAt: string
  now: number
}): string | null {
  if (input.requestStatus !== 'PENDING') return null
  if (Date.parse(input.expiresAt) <= input.now) return null
  if (input.delayMinutes >= DELAY_WAIVER_MINUTES) {
    return 'This visit moves later by at least 10 minutes. The studio checks its cancellation policy when you cancel.'
  }
  if (input.delayMinutes > 0) {
    return 'This later change is under 10 minutes. The usual cancellation notice still applies, and the studio checks it when you cancel.'
  }
  return 'An earlier time does not remove the usual cancellation notice. The studio checks that when you cancel.'
}

export function formatInstant(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date)
}

type WallParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function wallParts(instant: Date, timeZone: string): WallParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  }
}

export function wallTimeToUtc(wall: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(wall)
  if (!match) throw new Error('Choose a date and time')
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const wanted = Date.UTC(year, month - 1, day, hour, minute)
  const guess = new Date(wanted)
  const seen = wallParts(guess, timeZone)
  const seenUtc = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute)
  const corrected = new Date(wanted - (seenUtc - wanted))
  const check = wallParts(corrected, timeZone)
  if (
    check.year !== year ||
    check.month !== month ||
    check.day !== day ||
    check.hour !== hour ||
    check.minute !== minute
  ) {
    throw new Error('That local time does not exist in this time zone')
  }
  return corrected.toISOString()
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}
