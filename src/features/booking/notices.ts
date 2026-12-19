export type Notice = {
  id: string
  userId: string
  title: string
  body?: string
  isRead: boolean
  createdAt: string
  payload?: { appointmentId?: string }
}

export function historyFor(rows: Notice[], user: string) {
  const seen = new Set<string>()
  return rows.filter((row) => {
    if (row.userId !== user || seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })
}

export function destination(row: Notice, tech: boolean) {
  const id = row.payload?.appointmentId
  const root = tech ? '/technician' : '/client'
  return typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id)
    ? root + '/appointments/' + id
    : tech
      ? root
      : root + '/appointments'
}
