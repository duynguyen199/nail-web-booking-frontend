import { describe, expect, it } from 'vitest'
import { canChangeVisit, visitBucket } from './groups'

const now = Date.parse('2026-12-16T18:00:00.000Z')

describe('appointment groups', () => {
  it('keeps pending visits in their own group', () => {
    expect(visitBucket('PENDING', '2026-12-21T15:00:00.000Z', now)).toBe('pending')
  })

  it('treats a future confirmed visit as upcoming', () => {
    expect(visitBucket('CONFIRMED', '2026-12-21T15:00:00.000Z', now)).toBe('upcoming')
  })

  it('groups cancelled, declined, missed, and moved visits together', () => {
    expect(visitBucket('CANCELLED', '2026-12-21T15:00:00.000Z', now)).toBe('cancelled')
    expect(visitBucket('DENIED', '2026-12-21T15:00:00.000Z', now)).toBe('cancelled')
    expect(visitBucket('RESCHEDULED', '2026-12-21T15:00:00.000Z', now)).toBe('cancelled')
  })

  it('allows changes only while a visit is pending or confirmed', () => {
    expect(canChangeVisit('PENDING')).toBe(true)
    expect(canChangeVisit('CONFIRMED')).toBe(true)
    expect(canChangeVisit('CANCELLED')).toBe(false)
  })
})
