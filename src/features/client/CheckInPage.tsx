import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { checkInAppointment, getAppointmentEligibility } from '../booking/api'
import { formatWhen, zoneCaption } from '../booking/time'
import { listAppointments } from './api'
import { checkInCaption, nextEligibilityRefresh, readEligibility, type VisitEligibility } from './eligibility'
import { minutes, money, statusLabel } from './format'
import { Alert, Panel } from './ui'
import type { AppointmentVisit } from './types'

export function CheckInPage() {
  const { appointmentId = '' } = useParams()
  const [visit, setVisit] = useState<AppointmentVisit | null>(null)
  const [eligibility, setEligibility] = useState<VisitEligibility | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = () => {
      Promise.all([listAppointments(), getAppointmentEligibility(appointmentId).catch(() => null)])
        .then(([rows, body]) => {
          if (!active) return
          const match = rows.find((row) => row.id === appointmentId) ?? null
          setVisit(match)
          setEligibility(readEligibility(body) ?? (match ? readEligibility(match) : null))
        })
        .catch((reason: unknown) => {
          if (active) setError(authErrorMessage(reason, 'This visit could not be opened.'))
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }
    load()
    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [appointmentId])

  useEffect(() => {
    if (!eligibility) return
    const wait = nextEligibilityRefresh(eligibility)
    if (wait === null) return
    const timer = window.setTimeout(() => {
      getAppointmentEligibility(appointmentId)
        .then((body) => {
          const next = readEligibility(body)
          if (next) setEligibility(next)
        })
        .catch(() => undefined)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [appointmentId, eligibility])

  async function checkIn() {
    if (!visit || pending || !eligibility?.canCheckIn) return
    setPending(true)
    setError(null)
    try {
      const result = await checkInAppointment(visit.id)
      setVisit((current) => (current ? { ...current, status: result.status || 'CHECKED_IN' } : current))
      setDone(result.message || 'You are checked in.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Check-in is not open for this visit right now.'))
      const body = await getAppointmentEligibility(visit.id).catch(() => null)
      const next = readEligibility(body)
      if (next) setEligibility(next)
    } finally {
      setPending(false)
    }
  }

  const zone = eligibility?.technicianTimeZone || visit?.technicianTimeZone || 'UTC'
  const checkedIn = visit?.status === 'CHECKED_IN' || done !== null

  return (
    <Panel title="Check in" lede="This is the link from your appointment reminder.">
      <Link to={visit ? `/client/appointments/${visit.id}` : '/client/appointments'} className="text-sm font-semibold text-[#6e2c3a]">
        Open the visit
      </Link>
      <div className="mt-4">
        <Alert message={error} />
      </div>
      {loading ? <div className="mt-4 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && !visit ? <p className="mt-4 text-sm text-[#6d5b55]">That visit is not on this account.</p> : null}
      {visit ? (
        <div className="mt-4 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
          <p className="text-base font-bold">{visit.serviceName || visit.service?.name || 'Appointment'}</p>
          <p className="mt-1">{formatWhen(visit.startAt, zone)}</p>
          <p className="mt-1 text-[#6d5b55]">{zoneCaption(zone, new Date(visit.startAt))}</p>
          <p className="mt-1 text-[#6d5b55]">{money(visit.price)} · {minutes(visit.durationMinutes)}</p>
          <p className="mt-1 text-[#6d5b55]">Status {statusLabel(visit.status)}</p>
          {visit.status !== 'CONFIRMED' && visit.status !== 'CHECKED_IN' ? <p className="mt-3 text-[#6d5b55]">This visit is {statusLabel(visit.status).toLowerCase()}, so check-in is closed.</p> : null}
          {visit.status === 'CONFIRMED' && eligibility ? <p className="mt-3 text-[#6d5b55]">{checkInCaption(eligibility, formatWhen)}</p> : null}
          {checkedIn ? <p className="mt-3 font-semibold text-[#6e2c3a]">{done || 'You are checked in.'}</p> : null}
          {visit.status === 'CONFIRMED' && !done ? (
            <button type="button" disabled={pending || !eligibility?.canCheckIn} onClick={() => void checkIn()} className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
              {pending ? 'Checking in…' : 'Check in'}
            </button>
          ) : null}
        </div>
      ) : null}
    </Panel>
  )
}
