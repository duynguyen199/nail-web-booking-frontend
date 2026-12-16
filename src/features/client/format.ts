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
    DENIED: 'Denied',
    CANCELLED: 'Cancelled',
    COMPLETED: 'Completed',
    NO_SHOW: 'No show',
    CHECKED_IN: 'Checked in',
    RESCHEDULED: 'Rescheduled',
  }
  return labels[status] ?? status
}

export function designImage(design: Pick<PublicDesign, 'url' | 'photos'>): string {
  const photo = design.photos.find((item) => item.thumbnailUrl || item.url)
  return photo?.thumbnailUrl || photo?.url || design.url
}
