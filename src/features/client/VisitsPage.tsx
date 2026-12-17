import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { authErrorMessage, authorizedJson } from '../auth/api'
import { cancelAppointment, getSlots, rescheduleAppointment, uploadAppointmentReference, type SlotDay } from '../booking/api'
import { canChangeVisit, visitBucket, type VisitBucket } from '../booking/groups'
import { formatTime, formatWhen, shiftDate, todayInZone } from '../booking/time'
import { useConfirm } from '../confirmContext'
import { imageThumbnail, listAppointments, listTechnicians } from './api'
import { minutes, money, statusLabel } from './format'
import { Alert, Notice, Panel, PrimaryButton, ProgressBar } from './ui'
import { MAX_IMAGE_BYTES, type AppointmentVisit } from './types'

const buckets: Array<{ id: VisitBucket; label: string }> = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]

export function VisitsPage() {
  const { appointmentId = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [visits, setVisits] = useState<AppointmentVisit[]>([])
  const [bucket, setBucket] = useState<VisitBucket>('upcoming')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [moving, setMoving] = useState(false)
  const [date, setDate] = useState('')
  const [day, setDay] = useState<SlotDay | null>(null)
  const [startAt, setStartAt] = useState('')
  const [zone, setZone] = useState('UTC')
  const [references, setReferences] = useState<string[]>([])
  const [uploadRatio, setUploadRatio] = useState<number | null>(null)
  const [zones, setZones] = useState<Record<string, string>>({})

  async function reload() {
    const rows = [...(await listAppointments())].sort((a, b) => a.startAt.localeCompare(b.startAt))
    setVisits(rows)
    return rows
  }

  useEffect(() => {
    let active = true
    reload()
      .then((rows) => {
        const ids = [...new Set(rows.map((visit) => visit.techId))]
        return Promise.all(ids.map(async (id) => [id, await findZone(id)] as const))
      })
      .then((entries) => {
        if (active && entries) setZones(Object.fromEntries(entries))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Appointments could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const selected = visits.find((visit) => visit.id === appointmentId) ?? null

  useEffect(() => {
    if (!selected) return
    let active = true
    findZone(selected.techId)
      .then((next) => {
        if (!active) return
        setZone(next)
        setDate(todayInZone(next, new Date(selected.startAt)))
      })
      .catch(() => {
        if (active) setZone('UTC')
      })
    return () => {
      active = false
    }
  }, [selected])

  useEffect(() => {
    if (!moving || !selected || !date) return
    let active = true
    setDay(null)
    getSlots({
      techId: selected.techId,
      serviceId: selected.serviceId,
      date,
      ...(selected.portfolioImageId ? { portfolioImageId: selected.portfolioImageId } : {}),
    })
      .then((result) => {
        if (!active) return
        setDay(result)
        setZone(result.timeZone || 'UTC')
        setStartAt((current) => (result.availableSlots.some((slot) => slot.startAt === current) ? current : ''))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Open times could not be loaded.'))
      })
    return () => {
      active = false
    }
  }, [moving, selected, date])

  async function cancel(visit: AppointmentVisit) {
    const accepted = await confirm({
      title: 'Cancel this visit?',
      body: 'The booked price and duration stay on the record. A confirmed visit can only be cancelled before the studio notice window.',
      confirmLabel: 'Cancel visit',
    })
    if (!accepted) return
    setPending(true)
    setError(null)
    try {
      await cancelAppointment(visit.id)
      await reload()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The visit could not be cancelled.'))
    } finally {
      setPending(false)
    }
  }

  async function move(visit: AppointmentVisit) {
    if (!startAt || pending) return
    setPending(true)
    setError(null)
    try {
      const created = await rescheduleAppointment(visit.id, startAt)
      await reload()
      setMoving(false)
      setPending(false)
      navigate(`/client/appointments/${created.id}`)
    } catch (reason: unknown) {
      const message = authErrorMessage(reason, 'The visit could not be moved.')
      if (message === 'This time is already booked') setStartAt('')
      setError(message)
      setPending(false)
    }
  }

  async function addReference(file: File | undefined) {
    if (!file || !selected) return
    setError(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setError('Use a JPEG, PNG, or WebP photo up to 5 MB.')
      return
    }
    setUploadRatio(0)
    try {
      const image = await uploadAppointmentReference(selected.id, file, setUploadRatio)
      const blob = await imageThumbnail(image.id)
      setReferences((current) => [...current, URL.createObjectURL(blob)])
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The reference photo could not be added.'))
    } finally {
      setUploadRatio(null)
    }
  }

  if (appointmentId) {
    return (
      <Panel title="Visit" lede="Price and duration are the ones saved when this visit was booked.">
        <Link to="/client/appointments" className="text-sm font-semibold text-[#6e2c3a]">All visits</Link>
        <div className="mt-4">
          <Alert message={error} />
        </div>
        {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
        {!loading && !selected ? <p className="mt-4 text-sm text-[#6d5b55]">That visit is not on this account.</p> : null}
        {selected ? (
          <div className="mt-4">
            <Notice>{statusLabel(selected.status)}</Notice>
            <dl className="mt-4 space-y-2 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
              <Detail label="Service" value={selected.serviceName || selected.service?.name || 'Appointment'} />
              <Detail label="Technician" value={selected.tech?.username || 'Studio'} />
              <Detail label="Starts" value={formatWhen(selected.startAt, zone)} />
              <Detail label="Ends" value={formatTime(selected.endAt, zone)} />
              <Detail label="Price" value={money(selected.price)} />
              <Detail label="Duration" value={minutes(selected.durationMinutes)} />
              {selected.reason ? <Detail label="Notes" value={selected.reason} /> : null}
            </dl>
            {references.length > 0 ? (
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {references.map((src) => (
                  <li key={src}><img src={src} alt="Reference for this visit" className="aspect-square w-full rounded-2xl object-cover" /></li>
                ))}
              </ul>
            ) : null}
            <label className="mt-4 flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
              Add a reference photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void addReference(event.target.files?.[0]); event.target.value = '' }} />
            </label>
            <ProgressBar ratio={uploadRatio} />
            {canChangeVisit(selected.status) ? (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" disabled={pending} onClick={() => void cancel(selected)} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                  Cancel visit
                </button>
                <button type="button" onClick={() => setMoving((current) => !current)} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
                  {moving ? 'Close times' : 'Move visit'}
                </button>
              </div>
            ) : null}
            {moving ? (
              <div className="mt-4">
                <label className="block text-sm font-semibold" htmlFor="move-date">
                  New date
                  <input id="move-date" type="date" value={date} min={todayInZone(zone)} onChange={(event) => setDate(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4" />
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold" onClick={() => setDate((current) => { const today = todayInZone(zone); const next = shiftDate(current, -1); return next < today ? today : next })}>Previous day</button>
                  <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold" onClick={() => setDate((current) => shiftDate(current, 1))}>Next day</button>
                </div>
                {day?.closed ? <p className="mt-3 text-sm">The studio is closed{day.closed === 'holiday' ? ' for a holiday' : ' for a vacation'}.</p> : null}
                {!day?.closed && day?.availableSlots.length === 0 ? <p className="mt-3 text-sm">No open times on this date.</p> : null}
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {day?.availableSlots.map((slot) => (
                    <li key={slot.startAt}>
                      <button type="button" aria-pressed={startAt === slot.startAt} onClick={() => setStartAt(slot.startAt)} className={`min-h-11 w-full rounded-full text-sm font-semibold ${startAt === slot.startAt ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#c48b93] text-[#6e2c3a]'}`}>
                        {formatTime(slot.startAt, day.timeZone)}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-3">
                  <PrimaryButton pending={pending || !startAt} onClick={() => void move(selected)}>
                    {pending ? 'Moving…' : 'Confirm new time'}
                  </PrimaryButton>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Panel>
    )
  }

  const visible = visits.filter((visit) => matchesBucket(visit, bucket))
  return (
    <Panel title="Appointments" lede="Upcoming, pending, completed, and cancelled visits stay on your account.">
      <Alert message={error} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist">
        {buckets.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={bucket === item.id} onClick={() => setBucket(item.id)} className={`min-h-11 rounded-full text-sm font-semibold ${bucket === item.id ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7] text-[#6e2c3a]'}`}>
            {item.label}
          </button>
        ))}
      </div>
      {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && visible.length === 0 && !error ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">No {bucket} visits.</p>
      ) : null}
      <ul className="mt-4 grid grid-cols-1 gap-3">
        {visible.map((visit) => (
          <li key={visit.id}>
            <Link to={`/client/appointments/${visit.id}`} className="block rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="text-sm font-semibold text-[#6e2c3a]">{statusLabel(visit.status)}</p>
              <h2 className="mt-1 text-lg font-bold">{visit.serviceName || visit.service?.name || 'Appointment'}</h2>
              <p className="text-sm text-[#6d5b55]">{visit.tech?.username ? `With ${visit.tech.username}` : 'Technician'}</p>
              <p className="mt-2 text-sm">{formatWhen(visit.startAt, zones[visit.techId] || 'UTC')}</p>
              <p className="text-sm">{money(visit.price)} · {minutes(visit.durationMinutes)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function matchesBucket(visit: AppointmentVisit, bucket: VisitBucket): boolean {
  if (bucket === 'upcoming') {
    const start = new Date(visit.startAt).getTime()
    return (visit.status === 'CONFIRMED' || visit.status === 'CHECKED_IN' || visit.status === 'PENDING') && start >= Date.now()
  }
  return visitBucket(visit.status, visit.startAt) === bucket
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[#6d5b55]">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

async function findZone(techUserId: string): Promise<string> {
  for (let page = 1; page <= 8; page += 1) {
    const result = await listTechnicians(page)
    const match = result.data.find((item) => item.userId === techUserId)
    if (match && match.id !== match.userId) {
      const profile = await authorizedProfile(match.id)
      return profile.timeZone || 'UTC'
    }
    if (page >= result.totalPages) break
  }
  return 'UTC'
}

function authorizedProfile(id: string): Promise<{ timeZone: string | null }> {
  return authorizedJson<{ timeZone: string | null }>('GET', `/nail-tech-profile/${encodeURIComponent(id)}`)
}
