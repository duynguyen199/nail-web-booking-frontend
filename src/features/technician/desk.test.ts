import { describe, expect, it } from 'vitest'
import { bookedPrice, bookingSummary, createActionGate, revenueNote, stillOpen, techActions, visitsOnDate, weeklySummary } from './desk'

const startAt = '2026-12-16T14:00:00.000Z'

describe('technician desk', () => {
  it('does not treat a confirmed visit as finished because the start time passed', () => {
    expect(stillOpen('CONFIRMED')).toBe(true)
    expect(stillOpen('CHECKED_IN')).toBe(true)
    expect(stillOpen('COMPLETED')).toBe(false)
    const summary = bookingSummary(
      [{ id: '1', status: 'CONFIRMED', startAt, price: 90, durationMinutes: 80 }],
      ['2026-12-16'],
      'UTC',
    )
    expect(summary.completed).toBe(0)
    expect(summary.estimated).toBe(0)
    expect(summary.confirmed).toBe(1)
  })

  it('estimates revenue only from completed visit prices', () => {
    const visits = [
      { id: 'done', status: 'COMPLETED', startAt, price: 90, durationMinutes: 80 },
      { id: 'wait', status: 'PENDING', startAt, price: 120, durationMinutes: 60 },
      { id: 'moved', status: 'RESCHEDULED', startAt, price: 90, durationMinutes: 80 },
    ]
    expect(bookingSummary(visits, ['2026-12-16'], 'UTC').estimated).toBe(90)
    expect(bookedPrice({ price: 90, service: { price: 40 } })).toBe(90)
    expect(revenueNote).toContain('not a recorded payment')
  })

  it('places the same instant on different local dates', () => {
    const visit = { startAt: '2026-12-21T07:30:00.000Z' }
    expect(visitsOnDate([visit], '2026-12-21', 'America/New_York')).toHaveLength(1)
    expect(visitsOnDate([visit], '2026-12-21', 'America/Los_Angeles')).toHaveLength(0)
    expect(visitsOnDate([visit], '2026-12-20', 'America/Los_Angeles')).toHaveLength(1)
    expect(weeklySummary([{ id: '1', status: 'COMPLETED', startAt: visit.startAt, price: 40, durationMinutes: 30 }], '2026-12-21', 'America/New_York').estimated).toBe(40)
  })

  it('allows only the transitions a technician can make', () => {
    expect(techActions('PENDING')).toMatchObject({ accept: true, decline: true, complete: false, checkIn: false })
    expect(techActions('CONFIRMED')).toMatchObject({ accept: false, complete: true, cancel: true, reschedule: false, propose: true, checkIn: false })
    expect(techActions('CHECKED_IN')).toMatchObject({ complete: true, cancel: false, checkIn: false })
    expect(techActions('COMPLETED').complete).toBe(false)
    expect(techActions('NO_SHOW').cancel).toBe(false)
  })

  it('ignores a second action while the first is still running', async () => {
    const gate = createActionGate()
    let calls = 0
    async function run() {
      if (!gate.start()) return 'ignored'
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 15))
      gate.finish()
      return 'done'
    }
    const results = await Promise.all([run(), run()])
    expect(calls).toBe(1)
    expect(results.sort()).toEqual(['done', 'ignored'])
    expect(gate.start()).toBe(true)
    gate.finish()
  })
})
