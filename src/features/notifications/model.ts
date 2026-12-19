export type AppNotification = {
  id: string
  userId: string
  type: string
  title: string
  body: string | null
  isRead: boolean
  payload: Record<string, unknown> | null
  createdAt: string
  readAt: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const TYPE_LABELS: Record<string, string> = {
  PORTFOLIO_UPLOAD: 'Portfolio update',
  APPOINTMENT_CREATED: 'Appointment request',
  APPOINTMENT_CONFIRMED: 'Appointment confirmed',
  APPOINTMENT_DENIED: 'Appointment declined',
  GENERAL: 'Update',
  APPOINTMENT_CHECKED_IN: 'Checked in',
  APPOINTMENT_CANCELLED: 'Appointment cancelled',
  APPOINTMENT_NO_SHOW: 'Missed visit',
  APPOINTMENT_RESCHEDULED: 'Appointment rescheduled',
  APPOINTMENT_RESCHEDULE_REQUESTED: 'Running late',
  APPOINTMENT_RESCHEDULE_ACCEPTED: 'New time accepted',
  APPOINTMENT_RESCHEDULE_DECLINED: 'New time declined',
  APPOINTMENT_RESCHEDULE_WITHDRAWN: 'Proposal withdrawn',
  APPOINTMENT_RESCHEDULE_EXPIRED: 'Proposal expired',
  APPOINTMENT_RESCHEDULE_UNAVAILABLE: 'Proposed time unavailable',
}

export function notificationTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? 'Update'
}

export function unreadCount(items: AppNotification[]): number {
  return items.filter((item) => !item.isRead).length
}

export type NotificationPage = {
  items: AppNotification[]
  unreadCount: number
  nextCursor: string | null
}

export function appointmentIdFrom(notice: Pick<AppNotification, 'payload'>): string | null {
  const value = notice.payload?.appointmentId
  return typeof value === 'string' && UUID.test(value) ? value : null
}

export function rescheduleRequestIdFrom(notice: Pick<AppNotification, 'payload'>): string | null {
  const value = notice.payload?.rescheduleRequestId ?? notice.payload?.requestId
  return typeof value === 'string' && UUID.test(value) ? value : null
}

export function notificationDestination(role: 'CLIENT' | 'NAIL_TECH' | 'ADMIN', notice: Pick<AppNotification, 'payload' | 'type'>): string {
  const appointmentId = appointmentIdFrom(notice)
  const eventType = typeof notice.payload?.eventType === 'string' ? notice.payload.eventType : notice.type
  if (role === 'NAIL_TECH') {
    return appointmentId ? `/technician/appointments/${appointmentId}` : '/technician'
  }
  if (appointmentId && eventType === 'APPOINTMENT_REMINDER') return `/checkin/${appointmentId}`
  if (appointmentId) return `/client/appointments/${appointmentId}`
  return '/client/appointments'
}

export function asNotificationPage(value: unknown, userId: string): NotificationPage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { items: [], unreadCount: 0, nextCursor: null }
  }
  const row = value as Record<string, unknown>
  const items = asNotificationList(row.items, userId)
  const unreadCount = typeof row.unreadCount === 'number' && Number.isFinite(row.unreadCount) && row.unreadCount >= 0
    ? Math.floor(row.unreadCount)
    : items.filter((item) => !item.isRead).length
  const nextCursor = typeof row.nextCursor === 'string' && UUID.test(row.nextCursor) ? row.nextCursor : null
  return { items, unreadCount, nextCursor }
}

export function applyReadSync(items: AppNotification[], ids: string[], all: boolean): AppNotification[] {
  if (all) return items.map((item) => ({ ...item, isRead: true }))
  const marked = new Set(ids)
  return items.map((item) => (marked.has(item.id) ? { ...item, isRead: true } : item))
}

export function mergeNotices(current: AppNotification[], incoming: AppNotification[]): AppNotification[] {
  const byId = new Map(current.map((item) => [item.id, item]))
  for (const item of incoming) {
    const previous = byId.get(item.id)
    if (!previous) {
      byId.set(item.id, item)
      continue
    }
    const newer = item.createdAt >= previous.createdAt ? item : previous
    const older = newer === item ? previous : item
    byId.set(item.id, { ...older, ...newer, isRead: previous.isRead || item.isRead })
  }
  return [...byId.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export function asNotification(value: unknown, userId: string): AppNotification | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (typeof row.id !== 'string' || typeof row.userId !== 'string' || row.userId !== userId) return null
  const payload = row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
    ? row.payload as Record<string, unknown>
    : null
  return {
    id: row.id,
    userId: row.userId,
    type: typeof row.type === 'string' ? row.type : 'GENERAL',
    title: typeof row.title === 'string' ? row.title : notificationTypeLabel(typeof row.type === 'string' ? row.type : ''),
    body: typeof row.body === 'string' ? row.body : null,
    isRead: row.isRead === true,
    payload,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString(),
    readAt: typeof row.readAt === 'string' ? row.readAt : null,
  }
}

export function asNotificationList(value: unknown, userId: string): AppNotification[] {
  if (!Array.isArray(value)) return []
  return mergeNotices([], value.flatMap((item) => {
    const notice = asNotification(item, userId)
    return notice ? [notice] : []
  }))
}

const HISTORICAL = new Set(['RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'DENIED'])

export function canUploadReference(role: string, status: string): boolean {
  return role === 'CLIENT' && !HISTORICAL.has(status)
}

export function relativeTime(iso: string, now = Date.now(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'): string {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return iso
  const zone = timeZone
  const dayKey = (value: number) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
  const delta = now - then
  if (delta < 60_000) return 'Just now'
  if (dayKey(then) === dayKey(now)) {
    if (delta < 60 * 60_000) {
      const minutes = Math.floor(delta / 60_000)
      return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
    }
    const hours = Math.floor(delta / (60 * 60_000))
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dayKey(then) === dayKey(yesterday.getTime())) return 'Yesterday'
  return new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(then))
}

export function delayPhrase(minutes: number): string {
  if (minutes > 0) return `${minutes} minutes later`
  if (minutes < 0) return `${Math.abs(minutes)} minutes earlier`
  return 'Same start time'
}
