import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { acceptRescheduleRequest, cancelAppointment, checkInAppointment, declineRescheduleRequest, getAppointmentEligibility, getSlots, listRescheduleRequests, rescheduleAppointment, type RescheduleRequest, type SlotDay } from '../booking/api'
import { AppointmentReferences } from '../booking/references'
import { canChangeVisit, visitTabs, visitsInBucket, type VisitBucket } from '../booking/groups'
import { StatusBadge } from '../booking/status'
import { chosenSlot, slotConflict } from '../booking/submit'
import { formatTime, formatWhen, shiftDate, slotSample, todayInZone, zoneCaption } from '../booking/time'
import { useConfirm } from '../confirmContext'
import { connectNotifications } from '../reschedule/live'
import { ReferencePhoto } from '../reschedule/ReferencePhoto'
import { acceptanceState, countdown, requestStatusLabel } from '../reschedule/rules'
import { useNow } from '../reschedule/useNow'
import { listAppointments, studioForTechnician } from './api'
import { minutes, money, statusLabel } from './format'
import { canUploadReference, delayPhrase } from '../notifications/model'
import { checkInCaption, eligibilityFromVisit, nextEligibilityRefresh, readEligibility, type VisitEligibility } from './eligibility'
import { Alert, Panel, PrimaryButton } from './ui'
import type { AppointmentVisit } from './types'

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
  const [studios, setStudios] = useState<Record<string, StudioFacts>>({})
  const [slotNonce, setSlotNonce] = useState(0)
  const [requests, setRequests] = useState<RescheduleRequest[]>([])
  const [eligibility, setEligibility] = useState<VisitEligibility | null>(null)
  const expiredRefresh = useRef('')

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

  useEffect(() => {
    const key = requests.filter((request) => request.status === 'PENDING' && countdown(request.expiresAt, now).expired).map((request) => request.id).join(',')
    if (!key || expiredRefresh.current === key) return
    expiredRefresh.current = key
    void reload().catch(() => undefined)
  }, [now, requests])

  const selected = visits.find((visit) => visit.id === appointmentId) ?? null

  useEffect(() => {
    if (!selected) return
    let active = true
    if (selected.technicianTimeZone) setZone(selected.technicianTimeZone)
    findStudio(selected.techId)
      .then((next) => {
        if (!active) return
        setZone(selected.technicianTimeZone || next.timeZone)
        setStudios((current) => ({ ...current, [selected.techId]: next }))
        setDate(todayInZone(selected.technicianTimeZone || next.timeZone, new Date(selected.startAt)))
      })
      .catch(() => {
        if (active && !selected.technicianTimeZone) setZone('UTC')
      })
    return () => {
      active = false
    }
  }, [selected])

  useEffect(() => {
    if (!selected) {
      setEligibility(null)
      return
    }
    const fromVisit = eligibilityFromVisit(selected)
    if (fromVisit) setEligibility(fromVisit)
    let active = true
    const refresh = () => {
      getAppointmentEligibility(selected.id)
        .then((body) => {
          const next = readEligibility(body)
          if (active && next) {
            setEligibility(next)
            setZone(next.technicianTimeZone)
          }
        })
        .catch(() => undefined)
    }
    refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    const wait = fromVisit ? nextEligibilityRefresh(fromVisit) : null
    const timer = wait === null ? 0 : window.setTimeout(refresh, wait)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
      if (timer) window.clearTimeout(timer)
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
        const accepted = await acceptRescheduleRequest(request.id)
        const replacement = typeof accepted.replacementAppointmentId === 'string' ? accepted.replacementAppointmentId : null
        const rows = await reload()
        const next = replacement
          ? rows.find((visit) => visit.id === replacement)
          : rows.find((visit) => visit.rescheduledFromId === request.appointmentId && visit.status === 'CONFIRMED')
        if (next) navigate(`/client/appointments/${next.id}`)
        else if (replacement) navigate(`/client/appointments/${replacement}`)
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
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await checkInAppointment(visit.id)
      await reload()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Check-in is not open for this visit right now.'))
      await reload().catch(() => undefined)
    } finally {
      setPending(false)
    }
  }

  async function cancel(visit: AppointmentVisit) {
    const waiver = visit.cancellationNoticeWaived
      ? 'The studio waived the usual cancellation notice for this visit.'
      : visit.cancelUnavailableReason
    const accepted = await confirm({
      title: 'Cancel this visit?',
      body: waiver
        ? `${waiver} The booked price and duration stay on the record.`
        : 'The booked price and duration stay on the record.',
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
              <Detail label="Status" value={statusLabel(selected.status)} />
              {selected.reason ? <Detail label="Notes" value={selected.reason} /> : null}
            </dl>
            <AppointmentReferences appointmentId={selected.id} allowUpload={canUploadReference(user?.role ?? '', selected.status)} />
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
              return (
                <div key={request.id} className="mt-4 rounded-3xl bg-[#f4e4e6] px-4 py-4">
                  <h3 className="text-base font-bold">{request.status === 'PENDING' && decision.open ? 'Your technician requested a time change.' : (!decision.open && request.status === 'PENDING' ? decision.reason : requestStatusLabel(shown))}</h3>
                  <p className="mt-1 text-sm">{selected.tech?.username || 'Your technician'} · {studios[selected.techId]?.businessName || 'Studio'}</p>
                  <p className="mt-1 text-sm">Original {formatWhen(request.originalStartAt, zone)}</p>
                  <p className="text-sm">Proposed {formatWhen(request.proposedStartAt, zone)}</p>
                  <p className="text-sm">{delayPhrase(request.delayMinutes)}</p>
                  <p className="mt-1 text-sm text-[#6d5b55]">
                    {request.appointment?.serviceName || selected.serviceName} · {money(request.appointment?.price ?? selected.price)} · {minutes(request.appointment?.durationMinutes ?? selected.durationMinutes)}
                  </p>
                  {request.status === 'PENDING' ? (
                    <p className="mt-2 text-sm" aria-live="polite">
                      {clock.expired ? 'This proposal has expired.' : `${clock.label}. Respond by ${formatWhen(request.expiresAt, zone)}.`}
                    </p>
                  ) : null}
                  {request.reason ? <p className="mt-1 text-sm text-[#6d5b55]">{request.reason}</p> : null}
                  {request.personalizedMessage ? <p className="mt-1 text-sm">{request.personalizedMessage}</p> : null}
                  {request.status === 'PENDING' ? (
                    <>
                      {decision.open ? <p className="mt-2 text-sm text-[#6d5b55]">Your original time stays reserved until you accept. Accepting books a new visit and keeps this one as the earlier record. Keeping the original time leaves this visit unchanged.</p> : null}
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button type="button" disabled={pending || !decision.open} onClick={() => void answer(request, 'accept')} className="min-h-12 rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">Accept new time</button>
                        <button type="button" disabled={pending || !decision.open} onClick={() => void answer(request, 'decline')} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">Keep original time</button>
                      </div>
                    </>
                  ) : null}
                </div>
              )
            })}
            {selected.status === 'CONFIRMED' ? (
              <div className="mt-4">
                <p className="text-sm text-[#6d5b55]">{eligibility ? checkInCaption(eligibility, formatWhen) : 'Checking when check-in opens…'}</p>
                <button type="button" disabled={pending || !eligibility?.canCheckIn} onClick={() => void checkIn(selected)} className="mt-2 flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
                  {pending ? 'Checking in…' : 'Check in'}
                </button>
              </div>
            ) : null}
            {selected.status === 'CHECKED_IN' ? <p className="mt-4 text-sm font-semibold text-[#6e2c3a]">You are checked in.</p> : null}
            {selected.status !== 'CONFIRMED' && selected.status !== 'CHECKED_IN' && selected.status !== 'PENDING' ? (
              <p className="mt-4 text-sm text-[#6d5b55]">This visit is {statusLabel(selected.status).toLowerCase()}, so check-in, moving, and cancelling are closed.</p>
            ) : null}
            {(eligibility?.cancellationNoticeWaived || selected.cancellationNoticeWaived) ? <p className="mt-3 text-sm text-[#6d5b55]">The studio waived the usual cancellation notice for this visit.</p> : null}
            {(eligibility?.rescheduleNoticeWaived || selected.rescheduleNoticeWaived) ? <p className="mt-1 text-sm text-[#6d5b55]">The studio waived the usual rescheduling notice for this visit.</p> : null}
            {(eligibility?.canCancel === false ? eligibility.cancelUnavailableReason : selected.cancelUnavailableReason) ? <p className="mt-3 text-sm text-[#6d5b55]">{eligibility?.cancelUnavailableReason || selected.cancelUnavailableReason}</p> : null}
            {(eligibility?.canReschedule === false ? eligibility.rescheduleUnavailableReason : selected.rescheduleUnavailableReason) ? <p className="mt-1 text-sm text-[#6d5b55]">{eligibility?.rescheduleUnavailableReason || selected.rescheduleUnavailableReason}</p> : null}
            {canChangeVisit(selected.status) ? (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" disabled={pending || eligibility?.canCancel === false || selected.canCancel === false} onClick={() => void cancel({ ...selected, cancellationNoticeWaived: eligibility?.cancellationNoticeWaived ?? selected.cancellationNoticeWaived, cancelUnavailableReason: eligibility?.cancelUnavailableReason ?? selected.cancelUnavailableReason })} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                  Cancel appointment
                </button>
                <button type="button" disabled={eligibility?.canReschedule === false || selected.canReschedule === false} onClick={() => setMoving((current) => !current)} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                  {moving ? 'Close times' : (requests.some((request) => request.appointmentId === selected.id && request.status === 'PENDING') ? 'Choose another time' : 'Move visit')}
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
      <dt className="shrink-0 text-[#6d5b55]">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

function findStudio(techUserId: string): Promise<StudioFacts> {
  return studioForTechnician(techUserId)
}
