import { authorizedJson } from '../auth/api'
import { asNotification, asNotificationList, type AppNotification } from './model'

export function listNotifications(userId: string): Promise<AppNotification[]> {
  return authorizedJson<unknown>('GET', `/notification/${encodeURIComponent(userId)}`).then((body) => asNotificationList(body, userId))
}

export async function markNotificationRead(id: string, userId: string): Promise<AppNotification | null> {
  const body = await authorizedJson<unknown>('PATCH', `/notification/${encodeURIComponent(id)}/read`)
  return asNotification(body, userId)
}
