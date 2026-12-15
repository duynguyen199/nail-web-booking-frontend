import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { listAudit, searchUsers } from './api'
import { actionChoices, actionLabel, auditReason, isKnownAction, whenEt } from './format'
import { Alert, Panel, fieldClass } from './ui'
import type { AuditEntry } from './types'

export function AuditPage() {
  const [action, setAction] = useState('')
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    listAudit(action || undefined, page)
      .then(async (result) => {
        if (!active) return
        setEntries((current) => (page === 1 ? result.data : [...current, ...result.data]))
        setTotalPages(result.totalPages)
        const ids = result.data.flatMap((entry) => [entry.actorId, entry.targetType === 'User' ? entry.targetId : null])
        try {
          const resolved = await resolveNames(ids.filter((id): id is string => Boolean(id)))
          if (active) setNames((current) => ({ ...current, ...resolved }))
        } catch {
          if (active) setError('Names could not be loaded. Reference ids are shown instead.')
        }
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

  return (
    <Panel title="Audit log" lede="Each approval, suspension, category change, and design decision is recorded here.">
      <Alert message={error} />
      <label className="block text-sm font-semibold" htmlFor="audit-action">
        Action
        <select
          id="audit-action"
          value={action}
          onChange={(event) => {
            setPage(1)
            setAction(event.target.value)
          }}
          className={fieldClass}
        >
          <option value="">All actions</option>
          {actionChoices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      {loading && entries.length === 0 ? <p className="mt-4 text-[#6d5b55]">Loading the log…</p> : null}
      {!loading && entries.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No log entries.</p> : null}
      <ul className="mt-4 space-y-3">
        {entries.map((entry) => {
          const actor = named(entry.actorName, entry.actorUsername) || names[entry.actorId]
          const target =
            entry.targetType === 'User' && entry.targetId
              ? named(entry.targetName, entry.targetUsername) || names[entry.targetId]
              : null
          const reason = auditReason(entry.metadata)
          return (
            <li key={entry.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="font-semibold">{actionLabel(entry.action)}</p>
              <p className="mt-1 text-sm text-[#6d5b55]">{whenEt(entry.createdAt)}</p>
              <p className="mt-1 text-sm">Administrator {actor ?? 'Unknown administrator'}</p>
              {entry.targetType === 'User' ? <p className="mt-1 text-sm">Person {target ?? 'Unknown person'}</p> : null}
              {reason ? <p className="mt-2 text-sm leading-5">{reason}</p> : null}
              {!actor ? <p className="mt-2 text-xs text-[#6d5b55]">Reference {entry.actorId}</p> : null}
              {entry.targetType === 'User' && entry.targetId && !target ? (
                <p className="mt-1 text-xs text-[#6d5b55]">Reference {entry.targetId}</p>
              ) : null}
              {!isKnownAction(entry.action) ? <p className="mt-1 text-xs text-[#6d5b55]">Reference {entry.action}</p> : null}
            </li>
          )
        })}
      </ul>
      {page < totalPages ? (
        <button type="button" onClick={() => setPage((current) => current + 1)} className="mt-4 min-h-11 text-sm font-semibold text-[#6e2c3a]">
          Show more
        </button>
      ) : null}
    </Panel>
  )
}

function named(name?: string | null, username?: string | null): string {
  return name?.trim() || username?.trim() || ''
}

async function resolveNames(ids: string[]): Promise<Record<string, string>> {
  const wanted = new Set(ids)
  const names: Record<string, string> = {}
  if (wanted.size === 0) return names
  for (let page = 1; page <= 5 && wanted.size > 0; page += 1) {
    const result = await searchUsers({ page, limit: 100 })
    for (const person of result.data) {
      if (!wanted.has(person.id)) continue
      names[person.id] = person.username
      wanted.delete(person.id)
    }
    if (page >= result.totalPages) break
  }
  return names
}
