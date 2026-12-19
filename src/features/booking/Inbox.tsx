import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { authorizedJson } from '../auth/api'
import { connectNotifications } from '../reschedule/live'
import { destination, historyFor, type Notice } from './notices'

export function Inbox({ user, tech }: { user: string; tech: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<Notice[]>([])
  const [message, setMessage] = useState('Loading updates…')
  const [failed, setFailed] = useState('')
  const channel = useRef<BroadcastChannel | null>(null)
  const refresh = useRef(() => {})
  const pending = useRef(new Set<string>())
  useEffect(() => {
    let active = true
    let busy = false
    let again = false
    async function load() {
      if (!active) return
      if (busy) {
        again = true
        return
      }
      busy = true
      try {
        const data = await authorizedJson<Notice[]>('GET', '/notification/' + encodeURIComponent(user))
        if (active) {
          setRows(historyFor(data, user))
          setMessage('')
        }
      } catch {
        if (active) setMessage('Updates unavailable. Retry or sign in again.')
      } finally {
        busy = false
        if (again) {
          again = false
          void load()
        }
      }
    }
    refresh.current = load
    void load()
    const sync = typeof BroadcastChannel === 'function' ? new BroadcastChannel('visits-' + user) : null
    channel.current = sync
    if (sync) sync.onmessage = load
    const disconnect = connectNotifications(user, load)
    const timer = window.setInterval(() => {
      if (!document.hidden) void load()
    }, 60000)
    return () => {
      active = false
      window.clearInterval(timer)
      disconnect()
      sync?.close()
      channel.current = null
    }
  }, [user])

  async function read(row: Notice) {
    if (row.isRead || pending.current.has(row.id)) return
    pending.current.add(row.id)
    try {
      await authorizedJson('PATCH', '/notification/' + encodeURIComponent(row.id) + '/read')
      setRows((list) => list.map((item) => (item.id === row.id ? { ...item, isRead: true } : item)))
      setFailed('')
      channel.current?.postMessage('refresh')
      refresh.current()
    } catch {
      setFailed('Could not mark as read. Try again.')
    } finally {
      pending.current.delete(row.id)
    }
  }

  const count = rows.filter((row) => !row.isRead).length
  return (
    <>
      <button
        className="relative ml-auto grid size-12 place-items-center text-[#6e2c3a]"
        aria-label={`Notifications, ${count} unread`}
        onClick={() => {
          dialog.current?.showModal()
          refresh.current()
        }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 11a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 21q2 2 4 0M12 2v2" />
        </svg>
        {count > 0 && (
          <span className="absolute top-0 right-0 rounded-full bg-[#6e2c3a] px-1.5 text-xs text-white">
            {count}
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label="Notifications"
        className="m-auto max-h-[82dvh] w-[min(92vw,28rem)] rounded-3xl bg-[#fffaf7] text-[#39272a] backdrop:bg-black/35"
      >
        <header className="sticky top-0 flex items-center justify-between border-b border-[#eadeda] bg-[#fffaf7] px-5 py-3">
          <h2 className="text-lg font-bold">Notifications · {count} unread</h2>
          <button className="min-h-11 text-sm" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        {message && (
          <button className="p-5" onClick={() => refresh.current()}>
            {message}
          </button>
        )}
        {failed && (
          <p role="alert" className="px-5">
            {failed}
          </p>
        )}
        {!message && !rows.length && <p className="p-6">No appointment updates yet.</p>}
        {rows.map((row) => (
          <article
            key={row.id}
            className={'border-b border-[#eadeda] px-5 py-3 text-sm ' + (row.isRead ? '' : 'bg-[#f9ecec]')}
          >
            <Link
              className="block wrap-anywhere"
              to={destination(row, tech)}
              onClick={() => {
                void read(row)
                dialog.current?.close()
              }}
            >
              <strong>
                {!row.isRead && '● '}
                {row.title}
              </strong>
              <p>{row.body}</p>
              <time className="text-xs text-[#705956]">
                {new Date(row.createdAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </time>
            </Link>
            {!row.isRead && (
              <button className="min-h-11 font-bold text-[#6e2c3a]" onClick={() => void read(row)}>
                Mark as read
              </button>
            )}
          </article>
        ))}
      </dialog>
    </>
  )
}
