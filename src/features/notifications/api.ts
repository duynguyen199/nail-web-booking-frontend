import { authorizedJson } from '../auth/api'
import { asNotification, asNotificationPage, type AppNotification, type NotificationPage } from './model'

export function listNotifications(userId: string, cursor?: string | null): Promise<NotificationPage> {
  const params = new URLSearchParams()
  if (cursor) params.set('cursor', cursor)
  const query = params.toString()
  return authorizedJson<unknown>('GET', query ? `/notification?${query}` : '/notification').then((body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray((body as { items?: unknown }).items)) {
      throw new Error('Notifications could not be read.')
    }
    return asNotificationPage(body, userId)
  })
}

export function unreadNotificationCount(): Promise<number> {
  return authorizedJson<unknown>('GET', '/notification/unread-count').then((body) => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Notifications could not be read.')
    const count = (body as { unreadCount?: unknown }).unreadCount
    if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) throw new Error('Notifications could not be read.')
    return Math.floor(count)
  })
}

export function markAllNotificationsRead(): Promise<void> {
  return authorizedJson<unknown>('POST', '/notification/read-all').then(() => undefined)
}

export async function markNotificationRead(id: string, userId: string): Promise<AppNotification | null> {
  const body = await authorizedJson<unknown>('PATCH', `/notification/${encodeURIComponent(id)}/read`)
  return asNotification(body, userId)
}
