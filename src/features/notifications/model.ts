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

export function appointmentIdFrom(notice: Pick<AppNotification, 'payload'>): string | null {
  const value = notice.payload?.appointmentId
  return typeof value === 'string' && UUID.test(value) ? value : null
}

export function notificationDestination(role: 'CLIENT' | 'NAIL_TECH' | 'ADMIN', notice: Pick<AppNotification, 'payload' | 'type'>): string {
  const appointmentId = appointmentIdFrom(notice)
  if (role === 'NAIL_TECH') {
    return appointmentId ? `/technician/appointments/${appointmentId}` : '/technician'
  }
  if (appointmentId && notice.type === 'APPOINTMENT_CHECKED_IN') return `/checkin/${appointmentId}`
  if (appointmentId) return `/client/appointments/${appointmentId}`
  return '/client/appointments'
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

export function delayPhrase(minutes: number): string {
  if (minutes > 0) return `${minutes} minutes later`
  if (minutes < 0) return `${Math.abs(minutes)} minutes earlier`
  return 'Same start time'
}
