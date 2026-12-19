import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { createProposedTime, getSlots } from '../booking/api'
import { visitBucket, type VisitBucket } from '../booking/groups'
import { StatusBadge } from '../booking/status'
import { chosenSlot } from '../booking/submit'
import { formatTime, formatWhen, shiftDate, todayInZone, zoneCaption } from '../booking/time'
import { useConfirm } from '../confirmContext'
import { minutes, money, statusLabel } from '../client/format'
import { AppointmentReferences } from '../booking/references'
import {
  acceptAppointment,
  cancelTechAppointment,
  completeAppointment,
  declineAppointment,
  listTechAppointments,
  rescheduleTechAppointment,
  type TechVisit,
} from './appointments'
import { bookingSummary, createActionGate, revenueNote, staleUpdate, techActions, visitsOnDate, weeklySummary } from './desk'
import { DelayComposer } from './DelayComposer'
import { listMyDesigns } from './api'
import { getMyTechnician } from './api'
import { useAuth } from '../auth/context'
import { connectNotifications } from '../reschedule/live'
import { Alert, Notice, Panel, PrimaryButton } from './ui'
import type { PortfolioDesign } from './types'

const groups: Array<{ id: VisitBucket | 'today'; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'pending', label: 'Pending' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'declined', label: 'Declined' },
  { id: 'noshow', label: 'No-show' },
  { id: 'rescheduled', label: 'Rescheduled history' },
]

export function OverviewPage() {
  const { user } = useAuth()
  const { appointmentId = '' } = useParams()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [visits, setVisits] = useState<TechVisit[]>([])
  const [designs, setDesigns] = useState<PortfolioDesign[]>([])
  const [zone, setZone] = useState('UTC')
  const [studio, setStudio] = useState('Your studio')
  const [group, setGroup] = useState<(typeof groups)[number]['id']>('today')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [reason, setReason] = useState('')
  const [moving, setMoving] = useState(false)
  const [date, setDate] = useState('')
  const [slots, setSlots] = useState<Array<{ startAt: string }>>([])
  const [slotZone, setSlotZone] = useState('UTC')
  const [startAt, setStartAt] = useState('')
  const [gate] = useState(() => createActionGate())

  async function reload() {
    const [rows, profile, looks] = await Promise.all([listTechAppointments(), getMyTechnician().catch(() => null), listMyDesigns().catch(() => [])])
    const nextZone = profile?.timeZone || 'UTC'
    setVisits([...rows].sort((a, b) => a.startAt.localeCompare(b.startAt)))
    setDesigns(looks)
    setZone(nextZone)
    setStudio(profile?.businessName || profile?.username || 'Your studio')
    setDate((current) => current || todayInZone(nextZone))
    return rows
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
  const today = todayInZone(zone)
  const daySummary = bookingSummary(visits, [today], zone)
  const week = weeklySummary(visits, today, zone)

  useEffect(() => {
    if (!moving || !selected || !date) return
    let active = true
    getSlots({
      techId: selected.techId,
      serviceId: selected.serviceId,
      date,
      ...(selected.portfolioImageId ? { portfolioImageId: selected.portfolioImageId } : {}),
    })
      .then((result) => {
        if (!active) return
        setSlots(result.availableSlots)
        setSlotZone(result.timeZone || zone)
        setStartAt((current) => chosenSlot(current, result.availableSlots))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Open times could not be loaded.'))
      })
    return () => {
      active = false
    }
  }, [moving, selected, date, zone])

  async function run(task: () => Promise<void>) {
    if (!gate.start()) return
    setPending(true)
    setError(null)
    try {
      await task()
    } catch (reason: unknown) {
      const message = authErrorMessage(reason, 'That update could not be saved.')
      const status = reason instanceof AuthApiError ? reason.status : null
      if (staleUpdate(status, message)) await reload().catch(() => undefined)
      setError(message)
    } finally {
      gate.finish()
      setPending(false)
    }
  }

  if (appointmentId) {
    const actions = selected ? techActions(selected.status) : null
    const look = designs.find((item) => item.id === selected?.portfolioImageId)
    return (
      <Panel title="Appointment" lede={studio}>
        <Link to="/technician" className="text-sm font-semibold text-[#6e2c3a]">All appointments</Link>
        <div className="mt-4"><Alert message={error} /></div>
        {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
        {!loading && !selected ? <p className="mt-4 text-sm text-[#6d5b55]">That appointment is not on this studio.</p> : null}
        {selected && actions ? (
          <div className="mt-4">
            <StatusBadge status={selected.status} startAt={selected.startAt} />
            <dl className="mt-4 space-y-2 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
              <Row label="Client" value={selected.client?.username || 'Client'} />
              <Row label="Email" value={selected.client?.email || 'No email on file'} />
              <Row label="Look" value={look?.name || (selected.portfolioImageId ? 'Saved look' : 'No look attached')} />
              <Row label="Service" value={selected.serviceName || selected.service?.name || 'Appointment'} />
              <Row label="Price" value={money(selected.price)} />
              <Row label="Duration" value={minutes(selected.durationMinutes)} />
              <Row label="When" value={`${formatWhen(selected.startAt, zone)} – ${formatTime(selected.endAt, zone)}`} />
              <Row label="Time zone" value={zoneCaption(zone, new Date(selected.startAt))} />
              <Row label="Cleaning buffer" value={minutes(selected.bufferMinutes)} />
              <Row label="Status" value={statusLabel(selected.status)} />
              <Row label="Notes" value={selected.reason || 'No notes'} />
            </dl>
            <AppointmentReferences appointmentId={selected.id} allowUpload={false} />
            <p className="mt-3 text-sm text-[#6d5b55]">The price and duration are the ones saved when the visit was booked.</p>
            {selected.status === 'CHECKED_IN' ? <p className="mt-2 text-sm">The client is checked in.</p> : null}
            {selected.status === 'NO_SHOW' ? <p className="mt-2 text-sm">This visit was marked as a no-show.</p> : null}
            {actions.accept ? (
              <div className="mt-4">
                <PrimaryButton pending={pending} onClick={() => void run(async () => { await acceptAppointment(selected.id); await reload() })}>
                  {pending ? 'Saving…' : 'Accept request'}
                </PrimaryButton>
              </div>
            ) : null}
            {actions.decline ? (
              <label className="mt-4 block text-sm font-semibold" htmlFor="decline-reason">
                Reason for declining
                <textarea id="decline-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-24 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3" />
                <button type="button" disabled={pending || reason.trim().length === 0} onClick={() => void run(async () => { await declineAppointment(selected.id, reason.trim()); setReason(''); await reload() })} className="mt-2 min-h-12 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                  Decline request
                </button>
              </label>
            ) : null}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {actions.cancel ? (
                <button type="button" disabled={pending} onClick={() => void run(async () => {
                  const accepted = await confirm({ title: 'Cancel this visit?', body: 'The booked price and duration stay on the record.', confirmLabel: 'Cancel visit' })
                  if (!accepted) return
                  await cancelTechAppointment(selected.id, 'Cancelled by the studio')
                  await reload()
                })} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                  Cancel visit
                </button>
              ) : null}
              {actions.reschedule || actions.propose ? (
                <button type="button" onClick={() => setMoving((current) => !current)} className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
                  {moving ? 'Close times' : actions.propose ? 'Propose another time' : 'Reschedule'}
                </button>
              ) : null}
              {actions.complete ? (
                <button type="button" disabled={pending} onClick={() => void run(async () => {
                  const accepted = await confirm({ title: 'Mark this visit complete?', body: 'The saved price stays on the record. This does not take a payment.', confirmLabel: 'Complete visit' })
                  if (!accepted) return
                  await completeAppointment(selected.id)
                  await reload()
                })} className="min-h-12 rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
                  Complete visit
                </button>
              ) : null}
            </div>
            {moving ? (
              <div className="mt-4">
                <p className="text-sm font-semibold">{zoneCaption(slotZone, date ? new Date(`${date}T16:00:00.000Z`) : new Date())}</p>
                <label className="mt-3 block text-sm font-semibold" htmlFor="move-date">
                  New date
                  <input id="move-date" type="date" value={date} min={todayInZone(zone)} onChange={(event) => setDate(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4" />
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold" onClick={() => setDate((current) => shiftDate(current, -1))}>Previous day</button>
                  <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold" onClick={() => setDate((current) => shiftDate(current, 1))}>Next day</button>
                </div>
                {slots.length === 0 ? <p className="mt-3 text-sm">No open times on this date.</p> : null}
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {slots.map((slot) => (
                    <li key={slot.startAt}>
                      <button type="button" aria-pressed={startAt === slot.startAt} onClick={() => setStartAt(slot.startAt)} className={`min-h-11 w-full rounded-full text-sm font-semibold ${startAt === slot.startAt ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#c48b93] text-[#6e2c3a]'}`}>
                        {formatTime(slot.startAt, slotZone)}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-3">
                  <PrimaryButton pending={pending || !startAt} onClick={() => void run(async () => {
                    if (selected.status === 'CONFIRMED') {
                      await createProposedTime({
                        appointmentId: selected.id,
                        proposedStartAt: startAt,
                        reason: 'A different time works better.',
                      })
                      setMoving(false)
                      await reload()
                      return
                    }
                    const created = await rescheduleTechAppointment(selected.id, startAt)
                    await reload()
                    setMoving(false)
                    navigate(`/technician/appointments/${created.id}`)
                  })}>
                    {pending ? 'Saving…' : selected.status === 'CONFIRMED' ? 'Send for approval' : 'Request new time'}
                  </PrimaryButton>
                </div>
              </div>
            ) : null}
            {actions.propose ? (
              <DelayComposer visits={[selected]} zone={zone} focusId={selected.id} pending={pending} onDone={async () => { await reload() }} onError={setError} />
            ) : null}
          </div>
        ) : null}
      </Panel>
    )
  }

  const visible = visits.filter((visit) => (group === 'today' ? todayInZone(zone, new Date(visit.startAt)) === today : visitBucket(visit.status) === group))
  return (
    <Panel title="Appointments" lede={`${studio}. Counts follow the status saved on each visit.`}>
      <Alert message={error} />
      <div className="grid grid-cols-2 gap-2">
        <Summary label="Today" value={`${daySummary.total} visits`} detail={`${daySummary.pending} pending · ${daySummary.confirmed} confirmed`} />
        <Summary label="This week" value={`${week.total} visits`} detail={`${week.completed} completed`} />
      </div>
      <p className="mt-3 text-sm font-semibold">{money(week.estimated)} this week</p>
      <p className="text-sm text-[#6d5b55]">{revenueNote}</p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Appointment groups">
        {groups.map((item) => {
          const count = item.id === 'today' ? visitsOnDate(visits, today, zone).length : visits.filter((visit) => visitBucket(visit.status) === item.id).length
          return (
            <button key={item.id} type="button" role="tab" aria-selected={group === item.id} onClick={() => setGroup(item.id)} className={`min-h-11 rounded-full px-3 text-sm font-semibold ${group === item.id ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7] text-[#6e2c3a]'}`}>
              {item.label} {count}
            </button>
          )
        })}
      </div>
      {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && visible.length === 0 && !error ? <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm text-[#6d5b55]">Nothing in this group.</p> : null}
      {!appointmentId && (group === 'today' || group === 'upcoming') ? (
        <DelayComposer visits={visits} zone={zone} pending={pending} onDone={async () => { await reload() }} onError={setError} />
      ) : null}
      <ul className="mt-4 grid grid-cols-1 gap-3">
        {visible.map((visit) => (
          <li key={visit.id}>
            <Link to={`/technician/appointments/${visit.id}`} className={`block rounded-3xl border-l-4 px-4 py-4 ${accent(visit.status)}`}>
              <StatusBadge status={visit.status} startAt={visit.startAt} />
              <h2 className="mt-2 text-lg font-bold">{visit.serviceName || 'Appointment'}</h2>
              <p className="text-sm text-[#6d5b55]">{visit.client?.username || 'Client'}</p>
              <p className="mt-2 text-sm">{formatWhen(visit.startAt, zone)}</p>
              <p className="text-sm">{money(visit.price)} · {minutes(visit.durationMinutes)}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-[#6d5b55]">
        <Link to="/technician/calendar" className="font-semibold text-[#6e2c3a]">Open the calendar</Link>
      </p>
      {daySummary.completed > 0 ? <div className="mt-3"><Notice>{money(daySummary.estimated)} estimated from today’s completed visits.</Notice></div> : null}
    </Panel>
  )
}

function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-3xl bg-[#fffaf7] px-4 py-3">
      <p className="text-sm text-[#6d5b55]">{label}</p>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-sm text-[#6d5b55]">{detail}</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-[#6d5b55]">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  )
}

function accent(status: string): string {
  if (status === 'PENDING') return 'border-[#c48b93] bg-[#fffaf7]'
  if (status === 'CONFIRMED') return 'border-[#6e2c3a] bg-[#fffaf7]'
  if (status === 'CHECKED_IN') return 'border-[#c48b93] bg-[#f4e4e6]'
  if (status === 'COMPLETED') return 'border-[#2c211c] bg-[#fffaf7]'
  if (status === 'NO_SHOW' || status === 'DENIED') return 'border-[#6e2c3a] bg-[#fffaf7]'
  return 'border-[#e4d3cc] bg-[#fffaf7]'
}
