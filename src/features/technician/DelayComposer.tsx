import { useEffect, useState } from 'react'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { createProposedTime, createRescheduleRequests, delayPresets, listRescheduleRequests, maxDelayMinutes, previewDelay, previewProposedTime, withdrawRescheduleRequest, type DelayPreviewRow, type RescheduleRequest } from '../booking/api'
import { formatWhen, zoneCaption } from '../booking/time'
import { delayPhrase } from '../notifications/model'
import { countdown, requestStatusLabel, wallTimeToUtc } from '../reschedule/rules'
import { useNow } from '../reschedule/useNow'
import { PrimaryButton } from './ui'
import type { TechVisit } from './appointments'

export function DelayComposer({
  visits,
  zone,
  focusId,
  pending,
  onDone,
  onError,
}: {
  visits: TechVisit[]
  zone: string
  focusId?: string
  pending: boolean
  onDone: () => Promise<void>
  onError: (message: string) => void
}) {
  const now = useNow()
  const confirmed = visits.filter((visit) => visit.status === 'CONFIRMED' && Date.parse(visit.endAt) > now)
  const choices = focusId ? confirmed.filter((visit) => visit.id === focusId) : confirmed
  const [picked, setPicked] = useState<string[]>(focusId && confirmed.some((visit) => visit.id === focusId) ? [focusId] : [])
  const [minutesLate, setMinutesLate] = useState(15)
  const [custom, setCustom] = useState('')
  const [reason, setReason] = useState('I am running late.')
  const [message, setMessage] = useState('')
  const [alternateId, setAlternateId] = useState(focusId && confirmed.some((visit) => visit.id === focusId) ? focusId : '')
  const [alternateWall, setAlternateWall] = useState('')
  const [requests, setRequests] = useState<RescheduleRequest[]>([])
  const [preview, setPreview] = useState<DelayPreviewRow[]>([])
  const [sending, setSending] = useState(false)
  const delay = custom.trim() === '' ? minutesLate : Number(custom)
  const previewKey = (picked.length > 0 ? picked : choices.map((visit) => visit.id)).slice(0, 20).join('|')

  useEffect(() => {
    let active = true
    listRescheduleRequests()
      .then((rows) => {
        if (active) setRequests(rows)
      })
      .catch(() => {
        if (active) setRequests([])
      })
    return () => {
      active = false
    }
  }, [visits])

  useEffect(() => {
    const appointmentIds = previewKey ? previewKey.split('|') : []
    if (!Number.isInteger(delay) || delay < 1 || delay > maxDelayMinutes || appointmentIds.length === 0) return
    let active = true
    previewDelay({ delayMinutes: delay, appointmentIds })
      .then((result) => {
        if (active) setPreview(result.appointments)
      })
      .catch(() => {
        if (active) setPreview([])
      })
    return () => {
      active = false
    }
  }, [delay, previewKey])

  const blocked = picked.some((id) => preview.some((row) => row.appointmentId === id && (!row.eligible || !row.available)))

  async function send() {
    if (sending) return
    if (!Number.isInteger(delay) || delay < 1 || delay > maxDelayMinutes || picked.length === 0 || reason.trim().length === 0 || blocked) {
      onError('Choose at least one visit that is still open, a delay from 1 to 720 minutes, and a reason.')
      return
    }
    setSending(true)
    try {
      await createRescheduleRequests({
        appointmentIds: picked,
        delayMinutes: delay,
        reason: reason.trim(),
        ...(message.trim() ? { personalizedMessage: message.trim() } : {}),
      })
      setRequests(await listRescheduleRequests())
      await onDone()
    } catch (reason: unknown) {
      onError(authErrorMessage(reason, 'The request could not be sent.'))
    } finally {
      setSending(false)
    }
  }

  async function sendAlternate() {
    if (sending) return
    if (!alternateId || reason.trim().length === 0) {
      onError('Choose one client and a reason.')
      return
    }
    setSending(true)
    try {
      const proposedStartAt = wallTimeToUtc(alternateWall.slice(0, 16), zone)
      const checked = await previewProposedTime(alternateId, proposedStartAt)
      const row = checked.appointments[0]
      if (!row?.eligible || !row.available) {
        onError(row?.unavailableReason || 'That time is not available.')
        return
      }
      await createProposedTime({ appointmentId: alternateId, proposedStartAt, reason: reason.trim() })
      setAlternateWall('')
      setRequests(await listRescheduleRequests())
      await onDone()
    } catch (reason: unknown) {
      onError(reason instanceof Error ? reason.message : 'That time could not be proposed.')
    } finally {
      setSending(false)
    }
  }

  async function withdraw(id: string) {
    try {
      await withdrawRescheduleRequest(id)
      setRequests(await listRescheduleRequests())
      await onDone()
    } catch (reason: unknown) {
      const status = reason instanceof AuthApiError ? reason.status : null
      onError(status === 409 ? 'This request was already answered.' : authErrorMessage(reason, 'The request could not be withdrawn.'))
    }
  }

  return (
    <div className="mt-4 rounded-3xl bg-[#fffaf7] px-4 py-4">
      <h3 className="text-base font-bold">Running late</h3>
      <p className="mt-1 text-sm text-[#6d5b55]">
        Each client answers on their own. The original visit stays until they accept. Times use {zone}.
      </p>
      {choices.length === 0 ? <p className="mt-2 text-sm text-[#6d5b55]">No confirmed visit is still open for a new proposal.</p> : null}
      {choices.length > 0 && !focusId ? (
        <ul className="mt-3 space-y-2">
          {choices.map((visit) => {
            const row = preview.find((item) => item.appointmentId === visit.id)
            return (
              <li key={visit.id}>
                <label className="flex min-h-11 items-start gap-3 text-sm">
                  <input
                    className="mt-1"
                    type="checkbox"
                    checked={picked.includes(visit.id)}
                    onChange={() => setPicked((current) => (current.includes(visit.id) ? current.filter((id) => id !== visit.id) : [...current, visit.id]))}
                  />
                  <span>
                    {visit.client?.username || 'Client'} · {formatWhen(visit.startAt, zone)}
                    <span className="block text-[#6d5b55]">
                      {visit.serviceName} · ${visit.price} · {visit.durationMinutes} min
                      {visit.portfolioImageId ? ' · reference design stays' : ''}
                    </span>
                    {row?.proposedStartAt ? <span className="block text-[#6d5b55]">Proposed {formatWhen(row.proposedStartAt, zone)}</span> : null}
                    {row && (!row.eligible || !row.available) ? <span className="block text-[#6e2c3a]">{row.unavailableReason || 'That time is not open.'}</span> : null}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      ) : null}
      {focusId && choices.length > 0 ? (
        <p className="mt-2 text-sm text-[#6d5b55]">
          {(() => {
            const row = preview.find((item) => item.appointmentId === focusId)
            if (row?.eligible && row.available) return `Proposed ${formatWhen(row.proposedStartAt, zone)}`
            return row?.unavailableReason || 'Checking that time.'
          })()}
        </p>
      ) : null}
      {choices.length > 0 ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Delay">
            {delayPresets.map((value) => (
              <button key={value} type="button" aria-pressed={custom.trim() === '' && minutesLate === value} onClick={() => { setMinutesLate(value); setCustom('') }} className={`min-h-11 rounded-full px-3 text-sm font-semibold ${custom.trim() === '' && minutesLate === value ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#c48b93] text-[#6e2c3a]'}`}>
                {value} min
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm font-semibold" htmlFor="custom-delay">
            Custom delay in minutes
            <input id="custom-delay" inputMode="numeric" value={custom} onChange={(event) => setCustom(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4" />
          </label>
          <label className="mt-3 block text-sm font-semibold" htmlFor="delay-reason">
            Reason
            <textarea id="delay-reason" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-20 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3" />
          </label>
          <label className="mt-3 block text-sm font-semibold" htmlFor="delay-note">
            Message for every selected client
            <textarea id="delay-note" value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} className="mt-1 min-h-20 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3" />
          </label>
          <div className="mt-3">
            <PrimaryButton pending={pending || sending || picked.length === 0 || blocked} onClick={() => void send()}>
              {sending ? 'Sending…' : `Send ${picked.length === 1 ? 'request' : 'separate requests'}`}
            </PrimaryButton>
          </div>
          <h4 className="mt-4 text-sm font-bold">One different time</h4>
          <label className="mt-2 block text-sm font-semibold" htmlFor="alternate-client">
            Client
            <select id="alternate-client" value={alternateId} onChange={(event) => setAlternateId(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4">
              <option value="">Choose a client</option>
              {choices.map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {visit.client?.username || 'Client'} · {formatWhen(visit.startAt, zone)}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm font-semibold" htmlFor="alternate-start">
            Proposed start, {zoneCaption(zone)}
            <input id="alternate-start" type="datetime-local" value={alternateWall} onChange={(event) => setAlternateWall(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4" />
          </label>
          <button type="button" disabled={sending} onClick={() => void sendAlternate()} className="mt-3 min-h-12 w-full rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
            Propose this time
          </button>
        </>
      ) : null}
      {requests.length > 0 ? (
        <ul className="mt-4 space-y-2 text-sm">
          {requests.map((request) => {
            const visit = visits.find((item) => item.id === request.appointmentId || item.clientId === request.clientId)
            const clock = countdown(request.expiresAt, now)
            const shown = request.status === 'PENDING' && clock.expired ? 'EXPIRED' : request.status
            return (
              <li key={request.id} className="rounded-2xl border border-[#e4d3cc] px-3 py-3">
                <p className="font-semibold text-[#6e2c3a]">{requestStatusLabel(shown)}</p>
                <p>{visit?.client?.username || 'Client'}</p>
                <p>Original {formatWhen(request.originalStartAt, zone)}</p>
                <p>Proposed {formatWhen(request.proposedStartAt, zone)}</p>
                <p>{delayPhrase(request.delayMinutes)}</p>
                {request.appointment ? (
                  <p className="text-[#6d5b55]">
                    {request.appointment.serviceName} · ${request.appointment.price} · {request.appointment.durationMinutes} min
                    {request.appointment.portfolioImageId ? ' · reference design stays' : ''}
                  </p>
                ) : null}
                {request.status === 'PENDING' ? (
                  <p aria-live="polite">{clock.expired ? 'This proposal has expired.' : `${clock.label}. Respond by ${formatWhen(request.expiresAt, zone)}.`}</p>
                ) : null}
                {request.reason ? <p>{request.reason}</p> : null}
                {request.status === 'PENDING' ? (
                  <button type="button" disabled={clock.expired} onClick={() => void withdraw(request.id)} className="mt-2 min-h-11 rounded-full border border-[#c48b93] px-3 text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
                    Withdraw request
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
