export type VisitBucket = 'upcoming' | 'pending' | 'completed' | 'cancelled'

const cancelled = new Set(['CANCELLED', 'DENIED', 'NO_SHOW', 'RESCHEDULED'])

export function visitBucket(status: string, startAt: string, now = Date.now()): VisitBucket {
  if (cancelled.has(status)) return 'cancelled'
  if (status === 'COMPLETED') return 'completed'
  if (status === 'PENDING') return 'pending'
  const start = new Date(startAt).getTime()
  if (Number.isFinite(start) && start < now && status !== 'CHECKED_IN') return 'completed'
  return 'upcoming'
}

export function canChangeVisit(status: string): boolean {
  return status === 'PENDING' || status === 'CONFIRMED'
}
