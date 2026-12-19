import { describe, expect, it } from 'vitest'
import { checkInCaption, nextEligibilityRefresh, readEligibility } from './eligibility'

const sample = {
  canCheckIn: false,
  checkInOpensAt: '2027-03-08T14:30:00.000Z',
  checkInClosesAt: '2027-03-08T15:10:00.000Z',
  checkInUnavailableReason: 'Check-in is not open yet',
  serverTime: '2027-03-08T12:00:00.000Z',
  technicianTimeZone: 'America/New_York',
  canCancel: true,
  cancelUnavailableReason: null,
  cancellationNoticeWaived: false,
  canReschedule: true,
  rescheduleUnavailableReason: null,
  rescheduleNoticeWaived: false,
}

describe('appointment eligibility', () => {
  it('keeps the server fields and rejects a partial payload', () => {
    expect(readEligibility(sample)?.technicianTimeZone).toBe('America/New_York')
    expect(readEligibility({ canCheckIn: true })).toBeNull()
  })

  it('shows the server opening time before check-in opens', () => {
    const eligibility = readEligibility(sample)
    expect(eligibility && checkInCaption(eligibility, (iso) => iso)).toBe('Check-in opens 2027-03-08T14:30:00.000Z.')
  })

  it('schedules a refresh at the next server boundary', () => {
    const eligibility = readEligibility(sample)
    const now = Date.parse('2027-03-08T12:00:00.000Z')
    expect(eligibility && nextEligibilityRefresh(eligibility, now)).toBe(150 * 60_000 + 250)
  })
})
