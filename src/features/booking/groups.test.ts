import { describe, expect, it } from 'vitest'
import { statusBadgeLabel } from '../client/format'
import { canChangeVisit, visitBucket, visitTabs, visitsInBucket } from './groups'

describe('appointment groups', () => {
  it('keeps pending visits in their own group', () => {
    expect(visitBucket('PENDING')).toBe('pending')
  })

  it('treats a future confirmed visit as upcoming', () => {
    expect(visitBucket('CONFIRMED')).toBe('upcoming')
  })

  it('does not infer completion from the start time', () => {
    const startAt = '2026-12-16T14:00:00.000Z'
    const oneMinuteAfterStart = Date.parse('2026-12-16T14:01:00.000Z')
    expect(visitBucket('CONFIRMED')).toBe('upcoming')
    expect(statusBadgeLabel('CONFIRMED', startAt, oneMinuteAfterStart)).toBe('Awaiting completion')
    expect(visitBucket('COMPLETED')).toBe('completed')
  })

  it('uses the saved status for every appointment state', () => {
    expect(visitBucket('CHECKED_IN')).toBe('progress')
    expect(visitBucket('CANCELLED')).toBe('cancelled')
    expect(visitBucket('DENIED')).toBe('declined')
    expect(visitBucket('NO_SHOW')).toBe('noshow')
    expect(visitBucket('RESCHEDULED')).toBe('rescheduled')
  })

  it('keeps every visit in exactly one tab', () => {
    const startAt = '2026-12-16T14:00:00.000Z'
    const visits = [
      { id: 'pending', status: 'PENDING', startAt, durationMinutes: 80 },
      { id: 'confirmed-during', status: 'CONFIRMED', startAt, durationMinutes: 80 },
      { id: 'confirmed-later', status: 'CONFIRMED', startAt: '2026-12-21T15:00:00.000Z', durationMinutes: 80 },
      { id: 'checked-in', status: 'CHECKED_IN', startAt, durationMinutes: 80 },
      { id: 'completed', status: 'COMPLETED', startAt, durationMinutes: 80 },
      { id: 'cancelled', status: 'CANCELLED', startAt, durationMinutes: 80 },
      { id: 'declined', status: 'DENIED', startAt, durationMinutes: 80 },
      { id: 'missed', status: 'NO_SHOW', startAt, durationMinutes: 80 },
      { id: 'moved', status: 'RESCHEDULED', startAt, durationMinutes: 80 },
      { id: 'unknown', status: 'HOLD', startAt, durationMinutes: 80 },
    ]
    const seen = new Map<string, number>()
    for (const tab of visitTabs) {
      for (const visit of visitsInBucket(visits, tab.id)) {
        seen.set(visit.id, (seen.get(visit.id) ?? 0) + 1)
      }
    }
    expect(seen.size).toBe(visits.length)
    expect([...seen.values()].every((count) => count === 1)).toBe(true)
    expect(visitsInBucket(visits, 'upcoming').map((visit) => visit.id)).toEqual(['confirmed-during', 'confirmed-later', 'unknown'])
    expect(visitsInBucket(visits, 'completed').map((visit) => visit.id)).toEqual(['completed'])
  })

  it('allows changes only while a visit is pending or confirmed', () => {
    expect(canChangeVisit('PENDING')).toBe(true)
    expect(canChangeVisit('CONFIRMED')).toBe(true)
    expect(canChangeVisit('CHECKED_IN')).toBe(false)
    expect(canChangeVisit('CANCELLED')).toBe(false)
    expect(canChangeVisit('COMPLETED')).toBe(false)
  })
})
