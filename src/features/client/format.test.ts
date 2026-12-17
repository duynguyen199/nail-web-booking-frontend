import { describe, expect, it } from 'vitest'
import { statusBadgeLabel, statusLabel } from './format'

describe('appointment status labels', () => {
  it('names each saved status', () => {
    expect(statusLabel('PENDING')).toBe('Pending')
    expect(statusLabel('CONFIRMED')).toBe('Confirmed')
    expect(statusLabel('CHECKED_IN')).toBe('In progress')
    expect(statusLabel('COMPLETED')).toBe('Completed')
    expect(statusLabel('CANCELLED')).toBe('Cancelled')
    expect(statusLabel('DENIED')).toBe('Declined')
    expect(statusLabel('NO_SHOW')).toBe('No-show')
    expect(statusLabel('RESCHEDULED')).toBe('Rescheduled')
  })

  it('keeps a confirmed visit distinct from a pending one after the start time', () => {
    const startAt = '2026-12-16T14:00:00.000Z'
    const during = Date.parse('2026-12-16T14:01:00.000Z')
    expect(statusBadgeLabel('PENDING', startAt, during)).toBe('Pending')
    expect(statusBadgeLabel('CONFIRMED', startAt, during)).toBe('Awaiting completion')
    expect(statusBadgeLabel('CONFIRMED', '2026-12-21T15:00:00.000Z', during)).toBe('Confirmed')
  })
})
