import { describe, expect, it } from 'vitest'
import { asNotificationList, canUploadReference, delayPhrase, mergeNotices, notificationDestination, notificationTypeLabel, relativeTime, unreadCount, type AppNotification } from './model'

function notice(patch: Partial<AppNotification>): AppNotification {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user-1',
    type: 'APPOINTMENT_RESCHEDULE_REQUESTED',
    title: 'Running late',
    body: 'I am running late.',
    isRead: false,
    payload: { appointmentId: '22222222-2222-4222-8222-222222222222', requestId: '33333333-3333-4333-8333-333333333333' },
    createdAt: '2026-12-18T15:00:00.000Z',
    readAt: null,
    ...patch,
  }
}

describe('notification center', () => {
  it('uses readable labels and opens the appointment on the payload', () => {
    expect(notificationTypeLabel('APPOINTMENT_DENIED')).toBe('Appointment declined')
    expect(notificationTypeLabel('APPOINTMENT_RESCHEDULE_WITHDRAWN')).toBe('Proposal withdrawn')
    expect(notificationDestination('CLIENT', notice({}))).toBe('/client/appointments/22222222-2222-4222-8222-222222222222')
    expect(notificationDestination('NAIL_TECH', notice({}))).toBe('/technician/appointments/22222222-2222-4222-8222-222222222222')
    expect(notificationDestination('CLIENT', notice({ type: 'APPOINTMENT_CHECKED_IN' }))).toBe('/checkin/22222222-2222-4222-8222-222222222222')
    expect(notificationDestination('CLIENT', notice({ payload: null }))).toBe('/client/appointments')
  })

  it('drops another person, keeps one copy, and counts unread rows', () => {
    const parsed = asNotificationList([
      notice({}),
      notice({ userId: 'someone-else', id: '44444444-4444-4444-8444-444444444444' }),
      { id: 'not-a-notice' },
    ], 'user-1')
    expect(parsed).toHaveLength(1)
    const again = mergeNotices(parsed, [notice({ isRead: true })])
    expect(again).toHaveLength(1)
    expect(again[0]?.isRead).toBe(true)
    expect(unreadCount(parsed)).toBe(1)
    expect(unreadCount(again)).toBe(0)
  })

  it('lets a client add photos only on a visit that is still open', () => {
    expect(canUploadReference('CLIENT', 'CONFIRMED')).toBe(true)
    expect(canUploadReference('CLIENT', 'CHECKED_IN')).toBe(true)
    expect(canUploadReference('CLIENT', 'RESCHEDULED')).toBe(false)
    expect(canUploadReference('CLIENT', 'CANCELLED')).toBe(false)
    expect(canUploadReference('CLIENT', 'COMPLETED')).toBe(false)
    expect(canUploadReference('NAIL_TECH', 'CONFIRMED')).toBe(false)
    expect(delayPhrase(15)).toBe('15 minutes later')
    expect(delayPhrase(-20)).toBe('20 minutes earlier')
  })

  it('writes notification times in readable words', () => {
    const now = Date.parse('2026-12-18T20:00:00.000Z')
    const zone = 'America/New_York'
    expect(relativeTime('2026-12-18T19:59:30.000Z', now, zone)).toBe('Just now')
    expect(relativeTime('2026-12-18T19:55:00.000Z', now, zone)).toBe('5 minutes ago')
    expect(relativeTime('2026-12-18T18:00:00.000Z', now, zone)).toBe('2 hours ago')
    expect(relativeTime('2026-12-17T20:00:00.000Z', now, zone)).toBe('Yesterday')
    expect(relativeTime('2026-12-10T20:00:00.000Z', now, zone)).toBe('Dec 10, 2026')
  })
})
