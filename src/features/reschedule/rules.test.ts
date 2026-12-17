import { describe, expect, it } from 'vitest'
import {
  acceptanceState,
  countdown,
  formatInstant,
  waiverMessage,
  wallTimeToUtc,
} from './rules'

const pending = {
  requestStatus: 'PENDING',
  appointmentStatus: 'CONFIRMED',
  proposedStartAt: '2027-06-14T19:30:00.000Z',
  expiresAt: '2027-06-14T19:30:00.000Z',
  delayMinutes: 90,
  originalEndAt: '2027-06-14T19:00:00.000Z',
}

describe('running late rules', () => {
  it('keeps acceptance open after the original end and until the proposed start', () => {
    const during = Date.parse('2027-06-14T19:05:00.000Z')
    expect(acceptanceState({ ...pending, now: during })).toEqual({ open: true, reason: null })
  })

  it('closes acceptance at the exact proposed start', () => {
    const boundary = Date.parse(pending.proposedStartAt)
    expect(acceptanceState({ ...pending, now: boundary }).open).toBe(false)
    expect(acceptanceState({ ...pending, now: boundary }).reason).toMatch(/proposed start/)
  })

  it('refuses a checked-in, cancelled, or completed visit', () => {
    const now = Date.parse('2027-06-14T18:00:00.000Z')
    expect(acceptanceState({ ...pending, now, appointmentStatus: 'CHECKED_IN' }).open).toBe(false)
    expect(acceptanceState({ ...pending, now, appointmentStatus: 'CANCELLED' }).open).toBe(false)
    expect(acceptanceState({ ...pending, now, appointmentStatus: 'COMPLETED' }).open).toBe(false)
  })

  it('does not let an earlier proposal outlive the original end', () => {
    const now = Date.parse('2027-06-14T19:05:00.000Z')
    expect(acceptanceState({ ...pending, now, delayMinutes: -30 }).open).toBe(false)
  })

  it('counts down to the deadline and expires on it', () => {
    const expiresAt = '2027-06-14T19:30:00.000Z'
    const before = Date.parse('2027-06-14T18:24:00.000Z')
    expect(countdown(expiresAt, before)).toEqual({ expired: false, label: '1h 6m' })
    expect(countdown(expiresAt, Date.parse(expiresAt))).toEqual({ expired: true, label: 'Expired' })
  })

  it('shows the cancellation waiver only for a later delay of at least 10 minutes', () => {
    const now = Date.parse('2027-06-14T17:00:00.000Z')
    const base = { requestStatus: 'PENDING', expiresAt: '2027-06-14T19:30:00.000Z', now }
    expect(waiverMessage({ ...base, delayMinutes: 10 })).toMatch(/at least 10 minutes/)
    expect(waiverMessage({ ...base, delayMinutes: 45 })).toMatch(/at least 10 minutes/)
    expect(waiverMessage({ ...base, delayMinutes: 5 })).toMatch(/under 10 minutes/)
    expect(waiverMessage({ ...base, delayMinutes: -45 })).toMatch(/earlier time/)
    expect(waiverMessage({ ...base, delayMinutes: 30, requestStatus: 'EXPIRED' })).toBeNull()
  })

  it('formats the same instant differently in two time zones', () => {
    const iso = '2027-06-14T19:05:00.000Z'
    expect(formatInstant(iso, 'America/New_York')).toContain('3:05')
    expect(formatInstant(iso, 'America/Los_Angeles')).toContain('12:05')
  })

  it('converts a wall-clock time in the technician zone', () => {
    expect(wallTimeToUtc('2027-06-14T15:05', 'America/New_York')).toBe('2027-06-14T19:05:00.000Z')
    expect(wallTimeToUtc('2027-06-14T15:05', 'America/Los_Angeles')).toBe('2027-06-14T22:05:00.000Z')
    expect(() => wallTimeToUtc('2026-03-08T02:30', 'America/New_York')).toThrow(/does not exist/)
  })
})
