import { useEffect, useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { roleLabel, technicianLabel } from '../auth/labels'
import type { PublicUser } from '../auth/types'
import { approveTechnician, reactivateAccount, rejectTechnician, searchUsers, setRole, suspendAccount } from './api'
import { accountLabel } from './format'
import { Alert, Notice, Panel, QuietButton, fieldClass } from './ui'

const roles = [
  { value: '', label: 'Any role' },
  { value: 'CLIENT', label: 'Client' },
  { value: 'NAIL_TECH', label: 'Nail technician' },
  { value: 'ADMIN', label: 'Administrator' },
]
const accounts = [
  { value: '', label: 'Any account' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'DISABLED', label: 'Disabled' },
]
const technicianFilters = [
  { value: '', label: 'Any technician status' },
  { value: 'PENDING', label: 'Waiting for approval' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Not approved' },
  { value: 'SUSPENDED', label: 'Suspended' },
]

export function PeoplePage() {
  const { user, logoutAll } = useAuth()
  const confirm = useConfirm()
  const [q, setQ] = useState('')
  const [role, setRoleFilter] = useState('')
  const [accountStatus, setAccountStatus] = useState('')
  const [technicianStatus, setTechnicianStatus] = useState('')
  const [people, setPeople] = useState<PublicUser[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [rolesDraft, setRolesDraft] = useState<Record<string, string>>({})

  useEffect(() => {
    let active = true
    setLoading(true)
    searchUsers({
      q: q.trim() || undefined,
      role: role || undefined,
      accountStatus: accountStatus || undefined,
      technicianStatus: technicianStatus || undefined,
      page,
    })
      .then((result) => {
        if (!active) return
        setPeople((current) => (page === 1 ? result.data : [...current, ...result.data.filter((person) => !current.some((item) => item.id === person.id))]))
        setTotalPages(result.totalPages)
        setRolesDraft(Object.fromEntries(result.data.map((person) => [person.id, person.role])))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'People could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, role, accountStatus, technicianStatus, page])

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = String(form.get('q') ?? '')
    if (next.trim().length > 100) {
      setError('Search must be 100 characters or fewer.')
      return
    }
    setError(null)
    setPage(1)
    setQ(next)
    setRoleFilter(String(form.get('role') ?? ''))
    setAccountStatus(String(form.get('accountStatus') ?? ''))
    setTechnicianStatus(String(form.get('technicianStatus') ?? ''))
  }

  async function run(personId: string, action: (note?: string) => Promise<PublicUser>, done: string) {
    const note = notes[personId] ?? ''
    if (note.trim().length > 300) {
      setError('A note must be 300 characters or fewer.')
      return
    }
    setError(null)
    setNotice(null)
    setBusyId(personId)
    try {
      const updated = await action(note)
      setPeople((current) => current.map((person) => (person.id === updated.id ? updated : person)))
      setNotice(done)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That change could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  async function guarded(
    title: string,
    body: string,
    label: string,
    personId: string,
    action: (note?: string) => Promise<PublicUser>,
    done: string,
  ) {
    const accepted = await confirm({ title, body, confirmLabel: label })
    if (!accepted) return
    await run(personId, action, done)
  }

  async function onRole(person: PublicUser) {
    const next = rolesDraft[person.id]
    if (!next || next === person.role) return
    const accepted = await confirm({
      title: 'Change this role?',
      body: 'They will be signed out of every device.',
      confirmLabel: 'Save role',
    })
    if (!accepted) return
    setBusyId(person.id)
    setError(null)
    try {
      const updated = await setRole(person.id, next)
      setPeople((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setRolesDraft((current) => ({ ...current, [updated.id]: updated.role }))
      setNotice('Role saved. Their other sessions were signed out.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The role could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel title="People" lede="Search accounts, approve technicians, and suspend or restore access.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <form onSubmit={onSearch} className="space-y-3">
        <label className="block text-sm font-semibold" htmlFor="user-search">
          Search
          <input id="user-search" name="q" defaultValue={q} placeholder="Name, email, or phone" className={fieldClass} />
        </label>
        <Select name="role" label="Role" options={roles} defaultValue={role} />
        <Select name="accountStatus" label="Account" options={accounts} defaultValue={accountStatus} />
        <Select name="technicianStatus" label="Technician" options={technicianFilters} defaultValue={technicianStatus} />
        <button type="submit" className="min-h-12 w-full rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea]">
          Search
        </button>
      </form>
      {loading ? <p className="mt-4 text-[#6d5b55]">Loading people…</p> : null}
      {!loading && people.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No accounts match.</p> : null}
      <ul className="mt-4 space-y-3">
        {people.map((person) => {
          const self = person.id === user?.id
          return (
            <li key={person.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="text-base font-semibold">{person.username}</p>
              <p className="mt-1 text-sm text-[#6d5b55]">{person.email}</p>
              <p className="mt-1 text-sm text-[#6d5b55]">{person.phoneNumber}</p>
              <p className="mt-2 text-sm font-semibold text-[#6e2c3a]">
                {roleLabel(person.role)} · {accountLabel(person.accountStatus)}
                {person.role === 'NAIL_TECH' ? ` · ${technicianLabel(person.technicianStatus)}` : ''}
              </p>
              {self ? <p className="mt-2 text-sm text-[#6d5b55]">This is your account. You cannot change your own role or status.</p> : null}
              {!self ? (
                <>
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`note-${person.id}`}>
                    Note
                    <input
                      id={`note-${person.id}`}
                      value={notes[person.id] ?? ''}
                      onChange={(event) => setNotes((current) => ({ ...current, [person.id]: event.target.value }))}
                      className={fieldClass}
                    />
                  </label>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {person.role === 'NAIL_TECH' && person.technicianStatus !== 'APPROVED' ? (
                      <QuietButton
                        disabled={busyId === person.id}
                        onClick={() =>
                          void guarded('Approve this technician?', 'Their studio becomes visible to clients.', 'Approve', person.id, (note) => approveTechnician(person.id, note), 'Technician approved.')
                        }
                      >
                        Approve
                      </QuietButton>
                    ) : null}
                    {person.role === 'NAIL_TECH' && person.technicianStatus !== 'REJECTED' ? (
                      <QuietButton
                        disabled={busyId === person.id}
                        onClick={() =>
                          void guarded('Reject this technician?', 'They stay signed out until a later approval.', 'Reject', person.id, (note) => rejectTechnician(person.id, note), 'Technician rejected.')
                        }
                      >
                        Reject
                      </QuietButton>
                    ) : null}
                    {person.accountStatus === 'ACTIVE' ? (
                      <QuietButton
                        disabled={busyId === person.id}
                        onClick={() =>
                          void guarded('Suspend this account?', 'They are signed out and cannot sign in until you reactivate them.', 'Suspend', person.id, (note) => suspendAccount(person.id, note), 'Account suspended.')
                        }
                      >
                        Suspend
                      </QuietButton>
                    ) : (
                      <QuietButton
                        disabled={busyId === person.id}
                        onClick={() =>
                          void guarded('Reactivate this account?', 'They can sign in again.', 'Reactivate', person.id, (note) => reactivateAccount(person.id, note), 'Account reactivated.')
                        }
                      >
                        Reactivate
                      </QuietButton>
                    )}
                  </div>
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`role-${person.id}`}>
                    Role
                    <select
                      id={`role-${person.id}`}
                      value={rolesDraft[person.id] ?? person.role}
                      onChange={(event) => setRolesDraft((current) => ({ ...current, [person.id]: event.target.value }))}
                      className={fieldClass}
                    >
                      <option value="CLIENT">Client</option>
                      <option value="NAIL_TECH">Nail technician</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </label>
                  <div className="mt-3">
                    <QuietButton disabled={busyId === person.id || (rolesDraft[person.id] ?? person.role) === person.role} onClick={() => void onRole(person)}>
                      Save role
                    </QuietButton>
                  </div>
                </>
              ) : null}
            </li>
          )
        })}
      </ul>
      {page < totalPages ? (
        <button type="button" onClick={() => setPage((current) => current + 1)} className="mt-4 min-h-11 text-sm font-semibold text-[#6e2c3a]">
          Show more
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => {
          void confirm({
            title: 'Sign out everywhere?',
            body: 'This browser and every other device using this account will be signed out.',
            confirmLabel: 'Sign out everywhere',
          }).then((accepted) => {
            if (accepted) void logoutAll()
          })
        }}
        className="mt-6 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a]"
      >
        Sign out everywhere
      </button>
    </Panel>
  )
}

function Select({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string
  label: string
  options: { value: string; label: string }[]
  defaultValue: string
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select name={name} defaultValue={defaultValue} className={fieldClass} aria-label={label}>
        {options.map((option) => (
          <option key={option.value || 'any'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
