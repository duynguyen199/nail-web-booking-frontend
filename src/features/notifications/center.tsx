import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { formatWhen } from '../booking/time'
import { connectNotifications } from '../reschedule/live'
import { listNotifications, markAllNotificationsRead, markNotificationRead, unreadNotificationCount } from './api'
import { applyReadSync, mergeNotices, notificationDestination, notificationTypeLabel, relativeTime, type AppNotification } from './model'

const CHANNEL = 'nail-booking-notices'
const PING = 'nail-booking.noticePing'

export function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)
  const [zone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const loadRef = useRef(() => {})

  useEffect(() => {
    if (!user) return
    let active = true
    let busy = false
    let again = false
    const load = () => {
      if (!active) return
      if (busy) {
        again = true
        return
      }
      busy = true
      setLoading(true)
      Promise.all([listNotifications(user.id), unreadNotificationCount()])
        .then(([page, count]) => {
          if (!active) return
          setItems((current) => mergeNotices(current, page.items))
          setUnread(count)
          setNextCursor(page.nextCursor)
          setError(null)
        })
        .catch((reason: unknown) => {
          if (!active) return
          const status = reason instanceof AuthApiError ? reason.status : 0
          setError(status === 401 ? 'Sign in again to see notifications.' : authErrorMessage(reason, 'Notifications could not be loaded.'))
        })
        .finally(() => {
          busy = false
          if (active) setLoading(false)
          if (again) {
            again = false
            load()
          }
        })
    }
    loadRef.current = load
    load()
    const disconnect = connectNotifications(user.id, () => {
      load()
    }, (event) => {
      setItems((current) => applyReadSync(current, event.ids, event.all))
      if (event.all) setUnread(0)
      else void unreadNotificationCount().then((count) => {
        if (active) setUnread(count)
      }).catch(() => undefined)
    })
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
    channel?.addEventListener('message', load)
    const onStorage = (storageEvent: StorageEvent) => {
      if (storageEvent.key === PING) load()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      active = false
      disconnect()
      channel?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [user])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (open && !node.open) {
      node.showModal()
      closeButton.current?.focus()
    }
    if (!open && node.open) node.close()
  }, [open])

  if (!user || (user.role !== 'CLIENT' && user.role !== 'NAIL_TECH')) return null
  const person = user

  function announce() {
    localStorage.setItem(PING, String(Date.now()))
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL)
      channel.postMessage('refresh')
      channel.close()
    }
  }

  async function markRead(notice: AppNotification) {
    if (notice.isRead) return
    setItems((current) => current.map((item) => (item.id === notice.id ? { ...item, isRead: true } : item)))
    setUnread((current) => Math.max(0, current - 1))
    const saved = await markNotificationRead(notice.id, person.id).catch(() => null)
    if (saved) setItems((current) => mergeNotices(current, [saved]))
    else {
      setError('That notification could not be marked read. Try again.')
      loadRef.current()
    }
    announce()
  }

  async function markAll() {
    if (unread === 0 || marking) return
    setMarking(true)
    setError(null)
    try {
      await markAllNotificationsRead()
      setItems((current) => current.map((item) => ({ ...item, isRead: true })))
      setUnread(0)
      announce()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Notifications could not be marked read. Try again.'))
      loadRef.current()
    } finally {
      setMarking(false)
    }
  }

  async function loadMore() {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await listNotifications(person.id, nextCursor)
      setItems((current) => mergeNotices(current, page.items))
      setUnread(page.unreadCount)
      setNextCursor(page.nextCursor)
      setError(null)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'More notifications could not be loaded.'))
    } finally {
      setLoadingMore(false)
    }
  }

  async function openNotice(notice: AppNotification) {
    setOpen(false)
    await markRead(notice)
    navigate(notificationDestination(person.role, notice))
  }

  return (
    <div>
      <button
        type="button"
        aria-label={`Notifications, ${unread} unread`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true)
          loadRef.current()
        }}
        className="relative grid size-12 place-items-center text-[#6e2c3a]"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 11a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 21q2 2 4 0M12 2v2" />
        </svg>
        {unread > 0 ? <span className="absolute top-0 right-0 rounded-full bg-[#6e2c3a] px-1.5 text-xs text-[#f6f0ea]">{unread}</span> : null}
      </button>
      <dialog
        ref={dialog}
        aria-label="Notifications"
        onClose={() => setOpen(false)}
        className="m-auto max-h-[82dvh] w-[min(92vw,28rem)] rounded-3xl bg-[#fffaf7] p-0 text-[#2c211c] backdrop:bg-[#2c211c]/40"
      >
        <header className="sticky top-0 flex items-center justify-between gap-2 border-b border-[#e4d3cc] bg-[#fffaf7] px-4 py-3">
          <h2 className="text-base font-bold text-[#6e2c3a]">Notifications</h2>
          <div className="flex items-center gap-2">
            {unread > 0 ? (
              <button type="button" disabled={marking} onClick={() => void markAll()} className="min-h-11 text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                {marking ? 'Marking…' : 'Mark all as read'}
              </button>
            ) : null}
            <button ref={closeButton} type="button" onClick={() => setOpen(false)} className="min-h-11 text-sm font-semibold text-[#6e2c3a]">
              Close
            </button>
          </div>
        </header>
        <div className="max-h-[70dvh] overflow-y-auto px-4 py-3">
          {loading && items.length === 0 ? <div className="h-16 animate-pulse rounded-2xl bg-[#f4e4e6]" aria-busy="true" /> : null}
          {error ? (
            <div className="mb-3">
              <p role="alert" className="text-sm text-[#6e2c3a]">{error}</p>
              <button type="button" onClick={() => loadRef.current()} className="mt-2 min-h-11 text-sm font-semibold text-[#6e2c3a]">Try again</button>
            </div>
          ) : null}
          {!loading && !error && items.length === 0 ? <p className="text-sm text-[#6d5b55]">No notifications yet.</p> : null}
          <ul className="space-y-2">
            {items.map((notice) => (
              <li key={notice.id} className={`rounded-2xl px-3 py-3 ${notice.isRead ? 'bg-white' : 'bg-[#f4e4e6]'}`}>
                <button type="button" onClick={() => void openNotice(notice)} className="w-full text-left">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-[#6d5b55]">{notificationTypeLabel(notice.type)}</span>
                  <span className="mt-1 block text-sm font-semibold">{notice.title}</span>
                  {notice.body ? <span className="mt-1 block text-sm text-[#6d5b55]">{notice.body}</span> : null}
                  <time className="mt-1 block text-xs text-[#6d5b55]" dateTime={notice.createdAt} title={formatWhen(notice.createdAt, zone)}>
                    {relativeTime(notice.createdAt, Date.now(), zone)}
                  </time>
                </button>
                {!notice.isRead ? (
                  <button type="button" onClick={() => void markRead(notice)} className="mt-1 min-h-11 text-sm font-semibold text-[#6e2c3a]">
                    Mark as read
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <button type="button" disabled={loadingMore} onClick={() => void loadMore()} className="mt-3 min-h-11 w-full text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          ) : null}
        </div>
      </dialog>
    </div>
  )
}
