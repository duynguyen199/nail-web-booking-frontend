import { describe, expect, it } from 'vitest'
import { applyBookingError, chosenSlot, createSubmitGate, requestButtonLabel } from './submit'

describe('booking submission', () => {
  it('asks the studio to approve the visit', () => {
    expect(requestButtonLabel(false)).toBe('Request appointment')
    expect(requestButtonLabel(true)).toBe('Requesting…')
  })

  it('ignores a second submit while the first request is still running', async () => {
    const gate = createSubmitGate()
    let calls = 0
    async function submit() {
      if (!gate.start()) return 'ignored'
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 20))
      gate.succeed()
      return 'saved'
    }
    const results = await Promise.all([submit(), submit()])
    expect(calls).toBe(1)
    expect(results.sort()).toEqual(['ignored', 'saved'])
    expect(gate.start()).toBe(false)
  })

  it('lets the client retry after a failed request', () => {
    const gate = createSubmitGate()
    expect(gate.start()).toBe(true)
    gate.fail()
    expect(gate.start()).toBe(true)
    gate.succeed()
    expect(gate.start()).toBe(false)
  })

  it('drops a stale slot and returns to the open times after a conflict', () => {
    expect(chosenSlot('2026-12-21T15:00:00.000Z', [{ startAt: '2026-12-21T15:15:00.000Z' }])).toBe('')
    expect(chosenSlot('2026-12-21T15:15:00.000Z', [{ startAt: '2026-12-21T15:15:00.000Z' }])).toBe('2026-12-21T15:15:00.000Z')
    expect(
      applyBookingError(
        { startAt: '2026-12-21T15:00:00.000Z', confirmed: true, step: 'review' },
        409,
        'This time is already booked',
      ),
    ).toEqual({ startAt: '', confirmed: false, step: 'time', error: 'This time is already booked' })
  })

  it('keeps the review when a request fails for another reason', () => {
    const draft = { startAt: '2026-12-21T15:00:00.000Z', confirmed: true, step: 'review' as const }
    expect(applyBookingError(draft, 500, 'The appointment could not be booked.')).toEqual({
      ...draft,
      error: 'The appointment could not be booked.',
    })
    expect(applyBookingError(draft, 400, 'The technician is not available on this date').step).toBe('time')
  })
})
