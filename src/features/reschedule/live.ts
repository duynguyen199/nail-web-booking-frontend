import { io, type Socket } from 'socket.io-client'
import { apiBaseUrl } from '../auth/config'

export type LiveSocket = {
  on(event: string, listener: () => void): void
  close(): void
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

export function connectNotifications(userId: string, onChange: () => void): () => void {
  const socket: Socket = io(apiBaseUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
  })
  const detachSocket = attachLiveRefresh(socket, userId, onChange)
  const detachBrowser = attachBrowserRecovery(onChange)
  socket.io.on('reconnect', () => onChange())
  return () => {
    detachBrowser()
    detachSocket()
  }
}
