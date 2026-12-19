import { describe, expect, it } from 'vitest'
import { destination, historyFor } from './notices'

const row = {
  id: 'first',
  userId: 'client',
  title: 'Visit confirmed',
  createdAt: '2026-12-18',
  isRead: false,
}
describe('Appointment inbox', () => {
  it('isolates accounts and counts repeated notifications once', () => {
    expect(historyFor([row, row, { ...row, id: 'second', userId: 'other' }], 'client')).toEqual([row])
  })
  it('does not guess the visit from message text', () => {
    expect(destination(row, false)).toBe('/client/appointments')
    expect(destination(row, true)).toBe('/technician')
  })
  it('links the appointment to the right role', () => {
    const notice = { ...row, payload: { appointmentId: 'visit-1' } }
    expect(destination(notice, true)).toBe('/technician/appointments/visit-1')
    expect(destination(notice, false)).toBe('/client/appointments/visit-1')
  })
  it('ignores invalid link targets', () => {
    expect(destination({ ...row, payload: { appointmentId: '../profile' } }, false)).toBe(
      '/client/appointments',
    )
  })
})
