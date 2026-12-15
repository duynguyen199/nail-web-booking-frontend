import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { listAppointments } from './api'
import { minutes, money, statusLabel, visitWhen } from './format'
import { Alert, Panel } from './ui'
import type { AppointmentVisit } from './types'

export function VisitsPage() {
  const [visits, setVisits] = useState<AppointmentVisit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listAppointments()
      .then((rows) => {
        if (!active) return
        setVisits([...rows].sort((a, b) => b.startAt.localeCompare(a.startAt)))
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

  return (
    <Panel
      title="Visits"
      lede="Appointments already on your account. Choosing a new time is not part of this page."
    >
      <Alert message={error} />
      {loading ? <p className="text-[#6d5b55]">Loading visits…</p> : null}
      {!loading && visits.length === 0 && !error ? (
        <p className="rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          You do not have any appointments yet.
        </p>
      ) : null}
      <ul className="mt-4 grid grid-cols-1 gap-3">
        {visits.map((visit) => {
          const price = visit.service?.price
          const duration = visit.service?.durationMinutes
          return (
            <li key={visit.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="text-sm font-semibold text-[#6e2c3a]">{statusLabel(visit.status)}</p>
              <h2 className="mt-1 text-lg font-bold">{visit.service?.name || 'Appointment'}</h2>
              <p className="text-sm text-[#6d5b55]">{visit.tech?.username ? `With ${visit.tech.username}` : 'Technician'}</p>
              <p className="mt-2 text-sm">{visitWhen(visit.startAt)} ET</p>
              <p className="text-sm text-[#6d5b55]">Until {visitWhen(visit.endAt)} ET</p>
              {typeof price === 'number' && typeof duration === 'number' ? (
                <p className="mt-2 text-sm">
                  {money(price)} · {minutes(duration)}
                </p>
              ) : null}
              {visit.reason ? <p className="mt-2 text-sm leading-5 text-[#6d5b55]">{visit.reason}</p> : null}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
