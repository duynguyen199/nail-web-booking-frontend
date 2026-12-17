import { describe, expect, it } from 'vitest'
import { buildSchedule, monthCells, readSchedule, startOfWeek, zonedLocalToUtc } from './schedule'

describe('studio schedule', () => {
  it('reads a canonical week and keeps holidays', () => {
    const schedule = readSchedule({
      timeZone: 'America/New_York',
      week: { monday: [{ start: '09:00', end: '17:00' }], tuesday: [] },
      holidays: [{ date: '2026-12-25', name: 'Christmas' }],
      vacations: [{ startDate: '2026-12-28', endDate: '2026-12-30', name: 'Away' }],
    })
    expect(schedule.hours.monday).toBe('09:00-17:00')
    expect(schedule.hours.tuesday).toBe('')
    expect(schedule.holidays).toEqual([{ date: '2026-12-25', name: 'Christmas' }])
    const saved = buildSchedule({ ...schedule, timeZone: 'America/New_York' })
    expect(saved.error).toBeNull()
    expect(saved.document.holidays).toEqual([{ date: '2026-12-25', name: 'Christmas' }])
    expect(saved.document.vacations).toEqual([{ startDate: '2026-12-28', endDate: '2026-12-30', name: 'Away' }])
  })

  it('converts studio-local times for both coasts and daylight saving', () => {
    expect(zonedLocalToUtc('2026-12-21', '09:00', 'America/New_York')).toBe('2026-12-21T14:00:00.000Z')
    expect(zonedLocalToUtc('2026-07-21', '09:00', 'America/New_York')).toBe('2026-07-21T13:00:00.000Z')
    expect(zonedLocalToUtc('2026-12-21', '09:00', 'America/Los_Angeles')).toBe('2026-12-21T17:00:00.000Z')
    expect(zonedLocalToUtc('2026-03-08', '09:00', 'America/Los_Angeles')).toBe('2026-03-08T16:00:00.000Z')
  })

  it('builds a Sunday week and a month grid from the calendar date', () => {
    expect(startOfWeek('2026-12-17')).toBe('2026-12-13')
    expect(monthCells('2026-12-17')[0]).toBe('2026-11-29')
    expect(monthCells('2026-12-17')).toHaveLength(42)
  })
})
