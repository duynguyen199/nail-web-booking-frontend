import { describe, expect, it } from 'vitest'
import { formatTime, shiftDate, todayInZone } from './time'

describe('booking dates', () => {
  it('uses the technician calendar date', () => {
    expect(todayInZone('UTC', new Date('2026-12-21T23:30:00.000Z'))).toBe('2026-12-21')
    expect(todayInZone('America/New_York', new Date('2026-12-22T03:30:00.000Z'))).toBe('2026-12-21')
  })

  it('moves a calendar date without shifting the day for the local zone', () => {
    expect(shiftDate('2026-12-21', 1)).toBe('2026-12-22')
    expect(shiftDate('2026-12-21', -1)).toBe('2026-12-20')
  })

  it('formats a slot in the technician time zone', () => {
    expect(formatTime('2026-12-21T15:00:00.000Z', 'America/New_York')).toBe('10:00 AM')
  })
})
