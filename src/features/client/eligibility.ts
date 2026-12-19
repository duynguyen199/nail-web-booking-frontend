import type { AppointmentVisit } from './types'

export type VisitEligibility = {
  canCheckIn: boolean
  checkInOpensAt: string
  checkInClosesAt: string
  checkInUnavailableReason: string | null
  serverTime: string
  technicianTimeZone: string
  canCancel: boolean
  cancelUnavailableReason: string | null
  cancellationNoticeWaived: boolean
  canReschedule: boolean
  rescheduleUnavailableReason: string | null
  rescheduleNoticeWaived: boolean
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export function readEligibility(value: unknown): VisitEligibility | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const checkInOpensAt = text(row.checkInOpensAt)
  const checkInClosesAt = text(row.checkInClosesAt)
  const serverTime = text(row.serverTime)
  const technicianTimeZone = text(row.technicianTimeZone)
  if (!checkInOpensAt || !checkInClosesAt || !serverTime || !technicianTimeZone) return null
  if (typeof row.canCheckIn !== 'boolean' || typeof row.canCancel !== 'boolean' || typeof row.canReschedule !== 'boolean') return null
  return {
    canCheckIn: row.canCheckIn,
    checkInOpensAt,
    checkInClosesAt,
    checkInUnavailableReason: text(row.checkInUnavailableReason),
    serverTime,
    technicianTimeZone,
    canCancel: row.canCancel,
    cancelUnavailableReason: text(row.cancelUnavailableReason),
    cancellationNoticeWaived: row.cancellationNoticeWaived === true,
    canReschedule: row.canReschedule,
    rescheduleUnavailableReason: text(row.rescheduleUnavailableReason),
    rescheduleNoticeWaived: row.rescheduleNoticeWaived === true,
  }
}

export function eligibilityFromVisit(visit: AppointmentVisit): VisitEligibility | null {
  return readEligibility(visit)
}

export function checkInCaption(eligibility: VisitEligibility, format: (iso: string, zone: string) => string): string {
  if (eligibility.canCheckIn) return 'Check-in is open now.'
  if (eligibility.checkInUnavailableReason === 'Check-in is not open yet') {
    return `Check-in opens ${format(eligibility.checkInOpensAt, eligibility.technicianTimeZone)}.`
  }
  return eligibility.checkInUnavailableReason || 'Check-in is not available for this visit.'
}

export function nextEligibilityRefresh(eligibility: VisitEligibility, now = Date.now()): number | null {
  const skew = Date.parse(eligibility.serverTime) - now
  const serverNow = now + (Number.isNaN(skew) ? 0 : skew)
  const boundaries = [Date.parse(eligibility.checkInOpensAt), Date.parse(eligibility.checkInClosesAt)]
    .filter((instant) => !Number.isNaN(instant) && instant > serverNow)
    .sort((left, right) => left - right)
  const next = boundaries[0]
  if (next === undefined) return null
  return Math.max(250, next - serverNow + 250)
}
