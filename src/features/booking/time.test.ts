import { describe, expect, it } from 'vitest'
import { formatTime, formatWhen, shiftDate, slotSample, todayInZone, zoneCaption } from './time'

describe('booking dates', () => {
  it('uses the technician calendar date', () => {
    expect(todayInZone('UTC', new Date('2026-12-21T23:30:00.000Z'))).toBe('2026-12-21')
    expect(todayInZone('America/New_York', new Date('2026-12-22T03:30:00.000Z'))).toBe('2026-12-21')
  })

  it('keeps a usable instant when the reschedule date is not ready', () => {
    expect(Number.isNaN(slotSample('', undefined).getTime())).toBe(false)
    expect(slotSample('2026-12-21', '2026-12-21T15:00:00.000Z').toISOString()).toBe('2026-12-21T15:00:00.000Z')
  })

  it('moves a calendar date without shifting the day for the local zone', () => {
    expect(shiftDate('2026-12-21', 1)).toBe('2026-12-22')
    expect(shiftDate('2026-12-21', -1)).toBe('2026-12-20')
  })

  it('formats a slot in the technician time zone', () => {
    expect(formatTime('2026-12-21T15:00:00.000Z', 'America/New_York')).toBe('10:00 AM EST')
    expect(formatWhen('2026-12-21T15:00:00.000Z', 'America/New_York')).toBe('Mon, Dec 21, 10:00 AM EST')
    expect(zoneCaption('America/New_York', new Date('2026-12-21T15:00:00.000Z'))).toBe('Eastern Time (EST), America/New_York')
  })

  it('uses Eastern and Pacific clocks instead of the browser zone', () => {
    const iso = '2026-12-21T15:00:00.000Z'
    expect(formatTime(iso, 'America/New_York')).toBe('10:00 AM EST')
    expect(formatTime(iso, 'America/Los_Angeles')).toBe('7:00 AM PST')
    expect(formatTime('2026-07-21T15:00:00.000Z', 'America/New_York')).toBe('11:00 AM EDT')
    expect(formatTime('2026-07-21T15:00:00.000Z', 'America/Los_Angeles')).toBe('8:00 AM PDT')
  })

  it('follows daylight-saving transitions in Eastern and Pacific time', () => {
    expect(formatTime('2026-03-08T06:30:00.000Z', 'America/New_York')).toBe('1:30 AM EST')
    expect(formatTime('2026-03-08T07:30:00.000Z', 'America/New_York')).toBe('3:30 AM EDT')
    expect(formatTime('2026-03-08T09:30:00.000Z', 'America/Los_Angeles')).toBe('1:30 AM PST')
    expect(formatTime('2026-03-08T10:30:00.000Z', 'America/Los_Angeles')).toBe('3:30 AM PDT')
    expect(formatTime('2026-11-01T05:30:00.000Z', 'America/New_York')).toBe('1:30 AM EDT')
    expect(formatTime('2026-11-01T06:30:00.000Z', 'America/New_York')).toBe('1:30 AM EST')
    expect(formatTime('2026-11-01T08:30:00.000Z', 'America/Los_Angeles')).toBe('1:30 AM PDT')
    expect(formatTime('2026-11-01T09:30:00.000Z', 'America/Los_Angeles')).toBe('1:30 AM PST')
  })
})
