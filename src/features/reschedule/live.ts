import { io, type Socket } from 'socket.io-client'
import { currentAccessToken } from '../auth/api'
import { apiBaseUrl } from '../auth/config'

export type LiveSocket = {
  on(event: string, listener: () => void): void
  close(): void
}

export type ReadSync = {
  userId: string
  ids: string[]
  all: boolean
}

type Listener = {
  onChange: () => void
  onRead?: (event: ReadSync) => void
}

export function notificationEvent(userId: string): string {
  return `notification:${userId}`
}

export function attachLiveRefresh(socket: LiveSocket, userId: string, onChange: () => void): () => void {
  const refresh = () => onChange()
  socket.on('connect', refresh)
  socket.on('reconnect', refresh)
  socket.on(notificationEvent(userId), refresh)
  return () => socket.close()
}

export function attachBrowserRecovery(onChange: () => void): () => void {
  const refresh = () => onChange()
  const onVisible = () => {
    if (document.visibilityState === 'visible') refresh()
  }
  window.addEventListener('online', refresh)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('online', refresh)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

let socket: Socket | null = null
let owner: string | null = null
const listeners = new Set<Listener>()
let opening: Promise<void> | null = null
let browserDetach: (() => void) | null = null

function notifyChange() {
  for (const listener of listeners) listener.onChange()
}

function notifyRead(event: ReadSync) {
  for (const listener of listeners) listener.onRead?.(event)
}

function closeSocket() {
  socket?.removeAllListeners()
  socket?.close()
  socket = null
  owner = null
}

function readSync(value: unknown, userId: string): ReadSync | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (row.userId !== userId) return null
  const ids = Array.isArray(row.ids) ? row.ids.filter((id): id is string => typeof id === 'string') : []
  return { userId, ids, all: row.all === true }
}

async function openSocket(userId: string) {
  if (socket && owner === userId) return
  closeSocket()
  owner = userId
  const token = await currentAccessToken()
  if (!token || owner !== userId) return
  const next = io(apiBaseUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    auth: (callback) => {
      void currentAccessToken().then((fresh) => {
        callback({ token: fresh ?? '' })
      })
    },
  })
  socket = next
  next.on('connect', notifyChange)
  next.on(notificationEvent(userId), notifyChange)
  next.on('notification', notifyChange)
  next.on('notification.read', (payload: unknown) => {
    const event = readSync(payload, userId)
    if (event) notifyRead(event)
    notifyChange()
  })
  next.on('disconnect', (reason) => {
    if (reason !== 'io server disconnect' || owner !== userId) return
    void currentAccessToken().then((fresh) => {
      if (!fresh || owner !== userId || socket !== next) return
      next.connect()
    })
  })
  next.on('connect_error', () => {
    void currentAccessToken().then((fresh) => {
      if (fresh || owner !== userId || socket !== next) return
      next.disconnect()
    })
  })
  next.io.on('reconnect', notifyChange)
}

export function connectNotifications(userId: string, onChange: () => void, onRead?: (event: ReadSync) => void): () => void {
  const listener: Listener = { onChange, onRead }
  listeners.add(listener)
  if (!browserDetach) browserDetach = attachBrowserRecovery(notifyChange)
  if (!opening) {
    opening = openSocket(userId).finally(() => {
      opening = null
    })
  } else if (owner !== userId) {
    opening = opening.then(() => openSocket(userId)).finally(() => {
      opening = null
    })
  }
  const onSessionEnd = () => {
    listeners.clear()
    closeSocket()
  }
  window.addEventListener('nail-booking-session-ended', onSessionEnd)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('nail-booking-session-ended', onSessionEnd)
    if (listeners.size === 0) {
      browserDetach?.()
      browserDetach = null
      closeSocket()
    }
  }
}
