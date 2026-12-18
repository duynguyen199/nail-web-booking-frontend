import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { apiBaseUrl } from '../auth/config'
import { useAuth } from '../auth/context'
import { formatWhen } from '../booking/time'
import { listNotifications, markNotificationRead } from './api'
import { notificationEvent } from '../reschedule/live'
import { asNotification, mergeNotices, notificationDestination, notificationTypeLabel, unreadCount, type AppNotification } from './model'

const CHANNEL = 'nail-booking-notices'
const PING = 'nail-booking.noticePing'

export function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [zone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')

  useEffect(() => {
    if (!user) return
    let active = true
    const load = () => {
      setLoading(true)
      listNotifications(user.id)
        .then((rows) => {
          if (!active) return
          setItems((current) => mergeNotices(current, rows))
          setError(null)
        })
        .catch((reason: unknown) => {
          if (!active) return
          const status = reason instanceof AuthApiError ? reason.status : 0
          setError(status === 401 ? 'Sign in again to see notifications.' : authErrorMessage(reason, 'Notifications could not be loaded.'))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }
    load()
    const socket = io(apiBaseUrl, { transports: ['websocket', 'polling'], reconnection: true, reconnectionAttempts: Infinity })
    const event = notificationEvent(user.id)
    const onNotice = (payload: unknown) => {
      const notice = asNotification(payload, user.id)
      if (notice) setItems((current) => mergeNotices(current, [notice]))
      load()
    }
    socket.on('connect', load)
    socket.io.on('reconnect', load)
    socket.on(event, onNotice)
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
    channel?.addEventListener('message', load)
    const onStorage = (storageEvent: StorageEvent) => {
      if (storageEvent.key === PING) load()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('online', load)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      socket.close()
      channel?.close()
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('online', load)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user])

  if (!user || (user.role !== 'CLIENT' && user.role !== 'NAIL_TECH')) return null
  const person = user
  const unread = unreadCount(items)

  function announce() {
    localStorage.setItem(PING, String(Date.now()))
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL)
      channel.postMessage('refresh')
      channel.close()
    }
  }

  async function openNotice(notice: AppNotification) {
    setOpen(false)
    if (!notice.isRead) {
      setItems((current) => current.map((item) => (item.id === notice.id ? { ...item, isRead: true } : item)))
      const saved = await markNotificationRead(notice.id, person.id).catch(() => null)
      if (saved) setItems((current) => mergeNotices(current, [saved]))
      announce()
    }
    navigate(notificationDestination(person.role, notice))
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="relative min-h-11 rounded-full px-3 text-sm font-semibold text-[#6e2c3a]"
      >
        Notifications
        {unread > 0 ? <span className="ml-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#6e2c3a] px-1 text-xs text-[#f6f0ea]">{unread}</span> : null}
      </button>
      {open ? (
        <div id={panelId} className="fixed inset-x-4 top-16 z-30 max-h-[70dvh] overflow-y-auto rounded-3xl border border-[#e4d3cc] bg-[#fffaf7] p-3 shadow-lg md:absolute md:inset-x-auto md:right-0 md:top-auto md:mt-2 md:max-h-80 md:w-[22rem]">
          <p className="text-sm font-bold text-[#6e2c3a]">Notifications</p>
          {loading && items.length === 0 ? <div className="mt-3 h-16 animate-pulse rounded-2xl bg-[#f4e4e6]" /> : null}
          {error ? <p role="alert" className="mt-3 text-sm text-[#6e2c3a]">{error}</p> : null}
          {!loading && !error && items.length === 0 ? <p className="mt-3 text-sm text-[#6d5b55]">No notifications yet.</p> : null}
          <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {items.map((notice) => (
              <li key={notice.id}>
                <button type="button" onClick={() => void openNotice(notice)} className={`w-full rounded-2xl px-3 py-3 text-left ${notice.isRead ? 'bg-white' : 'bg-[#f4e4e6]'}`}>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-[#6d5b55]">{notificationTypeLabel(notice.type)}</span>
                  <span className="mt-1 block text-sm font-semibold">{notice.title}</span>
                  {notice.body ? <span className="mt-1 block text-sm text-[#6d5b55]">{notice.body}</span> : null}
                  <span className="mt-1 block text-xs text-[#6d5b55]">{formatWhen(notice.createdAt, zone)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
