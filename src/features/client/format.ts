import type { PublicDesign } from './types'

export function money(price: number): string {
  const hasCents = Math.round(price * 100) % 100 !== 0
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(price)
}

export function minutes(value: number): string {
  return `${Math.round(value)} min`
}

export function visitWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    CHECKED_IN: 'In progress',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    DENIED: 'Declined',
    NO_SHOW: 'No-show',
    RESCHEDULED: 'Rescheduled',
  }
  return labels[status] ?? status
}

export function statusBadgeLabel(status: string, startAt: string, now = Date.now()): string {
  if (status !== 'CONFIRMED') return statusLabel(status)
  const start = new Date(startAt).getTime()
  if (Number.isFinite(start) && start <= now) return 'Awaiting completion'
  return 'Confirmed'
}

export function designImage(design: Pick<PublicDesign, 'url' | 'photos'>): string {
  const photo = design.photos.find((item) => item.thumbnailUrl || item.url)
  return photo?.thumbnailUrl || photo?.url || design.url
}
