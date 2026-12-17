import { useEffect, useState } from 'react'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { createRescheduleRequests, delayPresets, listRescheduleRequests, maxDelayMinutes, previewDelay, withdrawRescheduleRequest, type DelayPreviewRow, type RescheduleRequest } from '../booking/api'
import { formatWhen } from '../booking/time'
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
  const confirmed = visits.filter((visit) => visit.status === 'CONFIRMED')
  const choices = focusId ? confirmed.filter((visit) => visit.id === focusId) : confirmed
  const [picked, setPicked] = useState<string[]>(focusId ? [focusId] : [])
  const [minutesLate, setMinutesLate] = useState(15)
  const [custom, setCustom] = useState('')
  const [reason, setReason] = useState('I am running late.')
  const [message, setMessage] = useState('')
  const [requests, setRequests] = useState<RescheduleRequest[]>([])
  const [preview, setPreview] = useState<DelayPreviewRow[]>([])
  const [sending, setSending] = useState(false)
  const delay = custom.trim() === '' ? minutesLate : Number(custom)
  const previewIds = choices.map((visit) => visit.id).join(',')

  useEffect(() => {
    let active = true
    listRescheduleRequests().then((rows) => { if (active) setRequests(rows) }).catch(() => { if (active) setRequests([]) })
    return () => { active = false }
  }, [visits])

  useEffect(() => {
    const appointmentIds = previewIds ? previewIds.split(',') : []
    if (!Number.isInteger(delay) || delay < 1 || delay > maxDelayMinutes || appointmentIds.length === 0) return
    let active = true
    previewDelay({ delayMinutes: delay, appointmentIds })
      .then((result) => { if (active) setPreview(result.appointments) })
      .catch(() => { if (active) setPreview([]) })
    return () => { active = false }
  }, [delay, previewIds])

  const blocked = picked.some((id) => preview.some((row) => row.appointmentId === id && (!row.eligible || !row.available)))
  const mine = requests.filter((request) => choices.some((visit) => visit.id === request.appointmentId))

  async function send() {
    if (sending) return
    if (!Number.isInteger(delay) || delay < 1 || delay > maxDelayMinutes || picked.length === 0 || reason.trim().length === 0 || blocked) {
      onError('Choose at least one visit, a delay from 1 to 720 minutes, and a reason.')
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

  if (choices.length === 0) return null
  return (
    <div className="mt-4 rounded-3xl bg-[#fffaf7] px-4 py-4">
      <h3 className="text-base font-bold">Running late</h3>
      <p className="mt-1 text-sm text-[#6d5b55]">Each client keeps the original time until they accept. Confirmed visits are not moved automatically.</p>
      {focusId ? (
        <p className="mt-2 text-sm text-[#6d5b55]">
          {(() => {
            const row = preview.find((item) => item.appointmentId === focusId)
            if (row && row.eligible && row.available) return `Proposed ${formatWhen(row.proposedStartAt, zone)}`
            return row?.unavailableReason || 'Checking that time.'
          })()}
        </p>
      ) : null}
      {!focusId ? (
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
                    {row?.proposedStartAt ? <span className="block text-[#6d5b55]">Proposed {formatWhen(row.proposedStartAt, zone)}</span> : null}
                    {row && (!row.eligible || !row.available) ? <span className="block text-[#6e2c3a]">{row.unavailableReason || 'That time is not open.'}</span> : null}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      ) : null}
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
        <textarea id="delay-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-20 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3" />
      </label>
      <label className="mt-3 block text-sm font-semibold" htmlFor="delay-note">
        Message for the client
        <textarea id="delay-note" value={message} onChange={(event) => setMessage(event.target.value)} className="mt-1 min-h-20 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3" />
      </label>
      <div className="mt-3">
        <PrimaryButton pending={pending || sending || picked.length === 0 || blocked} onClick={() => void send()}>
          {sending ? 'Sending…' : `Send ${picked.length === 1 ? 'request' : 'separate requests'}`}
        </PrimaryButton>
      </div>
      {mine.length > 0 ? (
        <ul className="mt-4 space-y-2 text-sm">
          {mine.map((request) => (
            <li key={request.id} className="rounded-2xl border border-[#e4d3cc] px-3 py-3">
              <p className="font-semibold">{request.status}</p>
              <p>{formatWhen(request.proposedStartAt, zone)}</p>
              {request.status === 'PENDING' ? (
                <button type="button" onClick={() => void withdraw(request.id)} className="mt-2 min-h-11 rounded-full border border-[#c48b93] px-3 text-sm font-semibold text-[#6e2c3a]">
                  Withdraw request
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
