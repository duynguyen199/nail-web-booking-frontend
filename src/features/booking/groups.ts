export type VisitBucket =
  | 'upcoming'
  | 'pending'
  | 'progress'
  | 'completed'
  | 'cancelled'
  | 'declined'
  | 'noshow'
  | 'rescheduled'

export const visitTabs: Array<{ id: VisitBucket; label: string }> = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'pending', label: 'Pending' },
  { id: 'progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'declined', label: 'Declined' },
  { id: 'noshow', label: 'No-show' },
  { id: 'rescheduled', label: 'Rescheduled history' },
]

export function visitBucket(status: string): VisitBucket {
  switch (status) {
    case 'PENDING':
      return 'pending'
    case 'CONFIRMED':
      return 'upcoming'
    case 'CHECKED_IN':
      return 'progress'
    case 'COMPLETED':
      return 'completed'
    case 'CANCELLED':
      return 'cancelled'
    case 'DENIED':
      return 'declined'
    case 'NO_SHOW':
      return 'noshow'
    case 'RESCHEDULED':
      return 'rescheduled'
    default:
      return 'upcoming'
  }
}

export function visitsInBucket<T extends { status: string }>(visits: T[], bucket: VisitBucket): T[] {
  return visits.filter((visit) => visitBucket(visit.status) === bucket)
}

export function canChangeVisit(status: string): boolean {
  return status === 'PENDING' || status === 'CONFIRMED'
}
