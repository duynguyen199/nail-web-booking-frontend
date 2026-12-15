import { useEffect, useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/api'
import { listAudit } from './api'
import { actionLabel, whenEt } from './format'
import { Alert, Panel, fieldClass } from './ui'
import type { AuditEntry } from './types'

export function AuditPage() {
  const [action, setAction] = useState('')
  const [draft, setDraft] = useState('')
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    listAudit(action || undefined, page)
      .then((result) => {
        if (!active) return
        setEntries(result.data)
        setTotalPages(result.totalPages)
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'The audit log could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [action, page])

  function onFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.trim().length > 80) {
      setError('An action name must be 80 characters or fewer.')
      return
    }
    setError(null)
    setPage(1)
    setAction(draft.trim())
  }

  return (
    <Panel title="Audit log" lede="Each approval, suspension, category change, and design decision is recorded here.">
      <Alert message={error} />
      <form onSubmit={onFilter}>
        <label className="block text-sm font-semibold" htmlFor="audit-action">
          Action
          <input id="audit-action" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="TECHNICIAN_APPROVED" className={fieldClass} />
        </label>
        <button type="submit" className="mt-3 min-h-12 w-full rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea]">
          Filter
        </button>
      </form>
      {loading ? <p className="mt-4 text-[#6d5b55]">Loading the log…</p> : null}
      {!loading && entries.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No log entries.</p> : null}
      <ul className="mt-4 space-y-3">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
            <p className="font-semibold">{actionLabel(entry.action)}</p>
            <p className="mt-1 text-sm text-[#6d5b55]">{whenEt(entry.createdAt)}</p>
            <p className="mt-1 text-sm text-[#6d5b55]">
              {entry.targetType}
              {entry.targetId ? ` · ${entry.targetId.slice(0, 8)}` : ''}
            </p>
            {entry.metadata?.note ? <p className="mt-2 text-sm leading-5">{entry.metadata.note}</p> : null}
          </li>
        ))}
      </ul>
      {page < totalPages ? (
        <button type="button" onClick={() => setPage((current) => current + 1)} className="mt-4 min-h-11 text-sm font-semibold text-[#6e2c3a]">
          Show more
        </button>
      ) : null}
    </Panel>
  )
}
