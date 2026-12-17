import { describe, expect, it } from 'vitest'
import { laterDelayWaivesNotice, rescheduleRequestBody } from './api'

describe('reschedule request body', () => {
  it('sends a delay for one or more appointments', () => {
    expect(rescheduleRequestBody({
      appointmentIds: ['a', 'b'],
      delayMinutes: 15,
      reason: 'Running late',
      personalizedMessage: 'Be there soon',
    })).toEqual({
      appointmentIds: ['a', 'b'],
      delayMinutes: 15,
      reason: 'Running late',
      personalizedMessage: 'Be there soon',
    })
  })

  it('sends a chosen time as one proposal', () => {
    expect(rescheduleRequestBody({
      appointmentIds: ['a'],
      proposedStartAt: '2027-06-14T16:00:00.000Z',
      reason: 'A different time works better.',
    })).toEqual({
      proposals: [{
        appointmentId: 'a',
        proposedStartAt: '2027-06-14T16:00:00.000Z',
        reason: 'A different time works better.',
      }],
    })
  })
})

describe('cancellation notice waiver', () => {
  it('waives notice only for a pending delay of at least 10 minutes', () => {
    expect(laterDelayWaivesNotice({ status: 'PENDING', delayMinutes: 10 })).toBe(true)
    expect(laterDelayWaivesNotice({ status: 'PENDING', delayMinutes: 9 })).toBe(false)
    expect(laterDelayWaivesNotice({ status: 'ACCEPTED', delayMinutes: 30 })).toBe(false)
    expect(laterDelayWaivesNotice({ status: 'DECLINED', delayMinutes: 30 })).toBe(false)
  })
})
