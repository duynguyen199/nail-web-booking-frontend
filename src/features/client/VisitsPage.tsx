import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AuthApiError, authErrorMessage, authorizedJson } from '../auth/api'
import { useAuth } from '../auth/context'
import { acceptRescheduleRequest, cancelAppointment, checkInAppointment, declineRescheduleRequest, getSlots, listRescheduleRequests, rescheduleAppointment, uploadAppointmentReference, type RescheduleRequest, type SlotDay } from '../booking/api'
import { canChangeVisit, visitTabs, visitsInBucket, type VisitBucket } from '../booking/groups'
import { StatusBadge } from '../booking/status'
import { chosenSlot, slotConflict } from '../booking/submit'
import { formatTime, formatWhen, shiftDate, slotSample, todayInZone, zoneCaption } from '../booking/time'
import { useConfirm } from '../confirmContext'
import { connectNotifications } from '../reschedule/live'
import { ReferencePhoto } from '../reschedule/ReferencePhoto'
import { acceptanceState, countdown, requestStatusLabel, waiverMessage } from '../reschedule/rules'
import { useNow } from '../reschedule/useNow'
import { imageThumbnail, listAppointments, listTechnicians } from './api'
import { minutes, money } from './format'
import { Alert, Panel, PrimaryButton, ProgressBar } from './ui'
import { MAX_IMAGE_BYTES, type AppointmentVisit } from './types'

type StudioFacts = {
  timeZone: string
  businessName: string | null
}

export function VisitsPage() {
  const { user } = useAuth()
  const now = useNow()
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
  const [studios, setStudios] = useState<Record<string, StudioFacts>>({})
  const [slotNonce, setSlotNonce] = useState(0)
  const [requests, setRequests] = useState<RescheduleRequest[]>([])

  async function reload() {
    const [rows, pendingRequests] = await Promise.all([
      listAppointments(),
      listRescheduleRequests().catch(() => []),
    ])
    const sorted = [...rows].sort((a, b) => a.startAt.localeCompare(b.startAt))
    setVisits(sorted)
    setRequests(pendingRequests)
    return sorted
  }

  const reloadRef = useRef(reload)
  reloadRef.current = reload

  useEffect(() => {
    if (!user?.id) return
    return connectNotifications(user.id, () => {
      void reloadRef.current()
    })
  }, [user?.id])

  useEffect(() => {
    let active = true
    reload()
      .then((rows) => {
        const ids = [...new Set(rows.map((visit) => visit.techId))]
        return Promise.all(ids.map(async (id) => [id, await findStudio(id)] as const))
      })
      .then((entries) => {
        if (active && entries) setStudios(Object.fromEntries(entries))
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
    findStudio(selected.techId)
      .then((next) => {
        if (!active) return
        setZone(next.timeZone)
        setStudios((current) => ({ ...current, [selected.techId]: next }))
        setDate(todayInZone(next.timeZone, new Date(selected.startAt)))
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
        setStartAt((current) => chosenSlot(current, result.availableSlots))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Open times could not be loaded.'))
      })
    return () => {
      active = false
    }
  }, [moving, selected, date, slotNonce])

  async function answer(request: RescheduleRequest, decision: 'accept' | 'decline') {
    setPending(true)
    setError(null)
    try {
      if (decision === 'accept') {
        await acceptRescheduleRequest(request.id)
        const rows = await reload()
        const next = rows.find((visit) => visit.rescheduledFromId === request.appointmentId && visit.status === 'CONFIRMED')
        if (next) navigate(`/client/appointments/${next.id}`)
      } else {
        await declineRescheduleRequest(request.id)
        await reload()
      }
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, decision === 'accept' ? 'That time could not be accepted. The original appointment is unchanged.' : 'The request could not be declined.'))
    } finally {
      setPending(false)
    }
  }

  async function checkIn(visit: AppointmentVisit) {
    setPending(true)
    setError(null)
    try {
      await checkInAppointment(visit.id)
      await reload()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Check-in is not open for this visit right now.'))
    } finally {
      setPending(false)
    }
  }

  async function cancel(visit: AppointmentVisit) {
    const waiver = requests
      .map((request) =>
        request.appointmentId === visit.id
          ? waiverMessage({
              delayMinutes: request.delayMinutes,
              requestStatus: request.status,
              expiresAt: request.expiresAt,
              now,
            })
          : null,
      )
      .find((message) => message)
    const accepted = await confirm({
      title: 'Cancel this visit?',
      body: waiver
        ? `${waiver} The booked price and duration stay on the record.`
        : 'The booked price and duration stay on the record. A confirmed visit can only be cancelled before the studio notice window.',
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
      const status = reason instanceof AuthApiError ? reason.status : null
      if (slotConflict(status, message)) {
        setStartAt('')
        setDay(null)
        setSlotNonce((current) => current + 1)
      }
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
            <StatusBadge status={selected.status} startAt={selected.startAt} />
            <dl className="mt-4 space-y-2 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
              <Detail label="Service" value={selected.serviceName || selected.service?.name || 'Appointment'} />
              <Detail label="Studio" value={studioLabel(selected, studios[selected.techId])} />
              <Detail label="Starts" value={formatWhen(selected.startAt, zone)} />
              <Detail label="Ends" value={formatTime(selected.endAt, zone)} />
              <Detail label="Time zone" value={zoneCaption(zone, new Date(selected.startAt))} />
              <Detail label="Price" value={money(selected.price)} />
              <Detail label="Duration" value={minutes(selected.durationMinutes)} />
              <Detail label="Status" value={selected.status} />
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
            <ReferencePhoto designId={selected.portfolioImageId} techId={selected.techId} />
            {requests.filter((request) => request.appointmentId === selected.id).map((request) => {
              const decision = acceptanceState({
                requestStatus: request.status,
                appointmentStatus: request.appointment?.status || selected.status,
                proposedStartAt: request.proposedStartAt,
                expiresAt: request.expiresAt,
                delayMinutes: request.delayMinutes,
                originalEndAt: request.originalEndAt,
                now,
              })
              const clock = countdown(request.expiresAt, now)
              const shown = request.status === 'PENDING' && clock.expired ? 'EXPIRED' : request.status
              const waiver = waiverMessage({
                delayMinutes: request.delayMinutes,
                requestStatus: request.status,
                expiresAt: request.expiresAt,
                now,
              })
              return (
                <div key={request.id} className="mt-4 rounded-3xl bg-[#f4e4e6] px-4 py-4">
                  <h3 className="text-base font-bold">{!decision.open && request.status === 'PENDING' ? decision.reason : requestStatusLabel(shown)}</h3>
                  <p className="mt-1 text-sm">Original {formatWhen(request.originalStartAt, zone)}</p>
                  <p className="text-sm">Proposed {formatWhen(request.proposedStartAt, zone)}</p>
                  <p className="mt-1 text-sm text-[#6d5b55]">
                    {request.appointment?.serviceName || selected.serviceName} · {money(request.appointment?.price ?? selected.price)} · {minutes(request.appointment?.durationMinutes ?? selected.durationMinutes)}
                  </p>
                  {request.status === 'PENDING' && !clock.expired ? (
                    <p className="mt-2 text-sm" aria-live="polite">{`Expires in ${clock.label}`}</p>
                  ) : null}
                  {request.reason ? <p className="mt-1 text-sm text-[#6d5b55]">{request.reason}</p> : null}
                  {request.personalizedMessage ? <p className="mt-1 text-sm">{request.personalizedMessage}</p> : null}
                  {waiver ? <p className="mt-2 text-sm text-[#6d5b55]">{waiver}</p> : null}
                  {decision.open ? (
                    <>
                      <p className="mt-2 text-sm text-[#6d5b55]">Your original time stays reserved until you accept. Accepting books a new visit and keeps this one as the earlier record. Declining keeps the original time. You can also choose another time below.</p>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button type="button" disabled={pending} onClick={() => void answer(request, 'accept')} className="min-h-12 rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">Accept new time</button>
                        <button type="button" disabled={pending} onClick={() => void answer(request, 'decline')} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">Keep original time</button>
                      </div>
                    </>
                  ) : null}
                </div>
              )
            })}
            {selected.status === 'CONFIRMED' ? (
              <button type="button" disabled={pending} onClick={() => void checkIn(selected)} className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
                Check in
              </button>
            ) : null}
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
                <p className="text-sm font-semibold">{zoneCaption(day?.timeZone || zone, slotSample(date, startAt))}</p>
                <label className="mt-3 block text-sm font-semibold" htmlFor="move-date">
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

  const visible = visitsInBucket(visits, bucket)
  const activeTab = visitTabs.find((item) => item.id === bucket)
  return (
    <Panel title="Appointments" lede="Each visit stays in the group that matches the status saved on your account.">
      <Alert message={error} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {visitTabs.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={bucket === item.id} onClick={() => setBucket(item.id)} className={`min-h-11 rounded-full px-3 text-sm font-semibold ${bucket === item.id ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7] text-[#6e2c3a]'}`}>
            {item.label}
            <span className="ml-1">{visitsInBucket(visits, item.id).length}</span>
          </button>
        ))}
      </div>
      {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && visible.length === 0 && !error ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">No {activeTab?.label.toLowerCase() ?? bucket} visits.</p>
      ) : null}
      <ul className="mt-4 grid grid-cols-1 gap-3">
        {visible.map((visit) => (
          <li key={visit.id}>
            <Link to={`/client/appointments/${visit.id}`} className="block rounded-3xl bg-[#fffaf7] px-4 py-4">
              <StatusBadge status={visit.status} startAt={visit.startAt} />
              <h2 className="mt-2 text-lg font-bold">{visit.serviceName || visit.service?.name || 'Appointment'}</h2>
              <p className="text-sm text-[#6d5b55]">{studioLabel(visit, studios[visit.techId])}</p>
              <p className="mt-2 text-sm">{studios[visit.techId] ? formatWhen(visit.startAt, studios[visit.techId].timeZone) : 'Loading studio time…'}</p>
              <p className="text-sm">{money(visit.price)} · {minutes(visit.durationMinutes)}</p>
              {requests.some((request) => request.appointmentId === visit.id) ? (
                <p className="mt-2 text-sm font-semibold text-[#6e2c3a]">
                  {requestStatusLabel(requests.find((request) => request.appointmentId === visit.id)?.status || '')}
                </p>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function studioLabel(visit: AppointmentVisit, studio?: StudioFacts): string {
  if (studio?.businessName) return studio.businessName
  if (visit.tech?.username) return visit.tech.username
  return 'Studio'
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[#6d5b55]">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

async function findStudio(techUserId: string): Promise<StudioFacts> {
  for (let page = 1; page <= 8; page += 1) {
    const result = await listTechnicians(page)
    const match = result.data.find((item) => item.userId === techUserId)
    if (match && match.id !== match.userId) {
      const profile = await authorizedProfile(match.id)
      return { timeZone: profile.timeZone || 'UTC', businessName: profile.businessName || match.businessName }
    }
    if (match) return { timeZone: 'UTC', businessName: match.businessName }
    if (page >= result.totalPages) break
  }
  return { timeZone: 'UTC', businessName: null }
}

function authorizedProfile(id: string): Promise<{ timeZone: string | null; businessName: string | null }> {
  return authorizedJson<{ timeZone: string | null; businessName: string | null }>('GET', `/nail-tech-profile/${encodeURIComponent(id)}`)
}
