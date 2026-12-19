import { statusLabel } from '../client/format'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AuthApiError, authErrorMessage, authorizedJson } from '../auth/api'
import { useAuth } from '../auth/context'
import { hourSummary } from '../technician/studio'
import { imageThumbnail, listDesigns, listTechnicians } from '../client/api'
import { money, minutes } from '../client/format'
import { Alert, Notice, Panel, PrimaryButton, ProgressBar } from '../client/ui'
import { MAX_IMAGE_BYTES, type PublicDesign, type PublicTechnician } from '../client/types'
import type { TechnicianProfile } from '../technician/types'
import { createAppointment, getSlots, uploadAppointmentReference, type SlotDay } from './api'
import { StatusBadge, RequestAppointmentButton } from './status'
import { applyBookingError, chosenSlot, createSubmitGate } from './submit'
import { formatTime, formatWhen, shiftDate, slotSample, todayInZone, zoneCaption } from './time'

type Offering = {
  id: string
  serviceId: string
  name: string
  description: string
  price: number
  durationMinutes: number
  isActive: boolean
}

type Step = 'service' | 'date' | 'time' | 'review'

const steps: Array<{ id: Step; label: string }> = [
  { id: 'service', label: 'Service' },
  { id: 'date', label: 'Date' },
  { id: 'time', label: 'Time' },
  { id: 'review', label: 'Review' },
]

export function BookPage() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const techUserId = params.get('tech') ?? ''
  const designId = params.get('design') ?? ''
  const [profile, setProfile] = useState<TechnicianProfile | null>(null)
  const [design, setDesign] = useState<PublicDesign | null>(null)
  const [offerings, setOfferings] = useState<Offering[]>([])
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState('')
  const [day, setDay] = useState<SlotDay | null>(null)
  const [startAt, setStartAt] = useState('')
  const [notes, setNotes] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [step, setStep] = useState<Step>('service')
  const [loading, setLoading] = useState(true)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState<{ id: string; status: string; startAt: string; endAt: string; serviceName: string; price: number; durationMinutes: number; currency: string } | null>(null)
  const [uploadRatio, setUploadRatio] = useState<number | null>(null)
  const [references, setReferences] = useState<string[]>([])
  const [gate] = useState(() => createSubmitGate())

  useEffect(() => {
    if (!techUserId) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    Promise.all([findTechnician(techUserId), listDesigns(techUserId), listOfferings(techUserId)])
      .then(([studio, designs, services]) => {
        if (!active) return
        setProfile(studio)
        const look = designs.find((item) => item.id === designId) ?? null
        setDesign(look)
        const activeServices = services.filter((item) => item.isActive)
        setOfferings(activeServices)
        const linked = look?.service?.isActive ? activeServices.find((item) => item.serviceId === look.service?.serviceId) : undefined
        setServiceId(linked?.serviceId ?? '')
        setDate(todayInZone(studio?.timeZone || 'UTC'))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'This studio could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [techUserId, designId])

  useEffect(() => {
    if (step !== 'time' && step !== 'review') return
    if (!techUserId || !serviceId || !date) return
    let active = true
    setSlotsLoading(true)
    getSlots({
      techId: techUserId,
      serviceId,
      date,
      portfolioImageId: linkedDesignId(design, serviceId),
    })
      .then((result) => {
        if (!active) return
        setDay(result)
        setStartAt((current) => chosenSlot(current, result.availableSlots))
      })
      .catch((reason: unknown) => {
        if (!active) return
        setDay(null)
        setStartAt('')
        setError(authErrorMessage(reason, 'Open times could not be loaded.'))
      })
      .finally(() => {
        if (active) setSlotsLoading(false)
      })
    return () => {
      active = false
    }
  }, [step, techUserId, serviceId, date, design])

  const selected = offerings.find((item) => item.serviceId === serviceId) ?? null
  const zone = day?.timeZone || profile?.timeZone || 'UTC'
  const price = day?.price ?? selected?.price
  const duration = day?.durationMinutes ?? selected?.durationMinutes
  const chosen = day?.availableSlots.find((slot) => slot.startAt === startAt) ?? null

  async function book() {
    if (!user || !selected || !chosen || !gate.start()) return
    setPending(true)
    setError(null)
    try {
      const created = await createAppointment({
        clientId: user.id,
        techId: techUserId,
        serviceId: selected.serviceId,
        startAt: chosen.startAt,
        ...(notes.trim() ? { reason: notes.trim() } : {}),
        ...(linkedDesignId(design, selected.serviceId) ? { portfolioImageId: design?.id } : {}),
      })
      gate.succeed()
      setBooked({
        id: created.id,
        status: created.status,
        startAt: created.startAt,
        endAt: created.endAt,
        serviceName: created.serviceName,
        price: created.price,
        durationMinutes: created.durationMinutes,
        currency: created.currency,
      })
    } catch (reason: unknown) {
      gate.fail()
      const message = authErrorMessage(reason, 'The appointment could not be booked.')
      const status = reason instanceof AuthApiError ? reason.status : null
      const next = applyBookingError({ startAt, confirmed, step }, status, message)
      setStartAt(next.startAt)
      setConfirmed(next.confirmed)
      setStep(next.step)
      if (next.step === 'time') setDay(null)
      setError(next.error)
    } finally {
      setPending(false)
    }
  }

  async function addReference(file: File | undefined) {
    if (!file || !booked) return
    setError(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That photo is larger than 5 MB.')
      return
    }
    setUploadRatio(0)
    try {
      const image = await uploadAppointmentReference(booked.id, file, setUploadRatio)
      const blob = await imageThumbnail(image.id)
      setReferences((current) => [...current, URL.createObjectURL(blob)])
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The reference photo could not be added.'))
    } finally {
      setUploadRatio(null)
    }
  }

  if (!techUserId) {
    return (
      <Panel title="Book" lede="Choose a studio before picking a time.">
        <Link to="/client" className="font-semibold text-[#6e2c3a]">Explore studios</Link>
      </Panel>
    )
  }

  if (booked) {
    return (
      <Panel title="Visit requested" lede="The status below is the one saved on your account.">
        <Alert message={error} />
        <StatusBadge status={booked.status} startAt={booked.startAt} />
        <div className="mt-3">
          <Notice>{statusSentence(booked.status)}</Notice>
        </div>
        <dl className="mt-4 space-y-2 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
          <Row label="Studio" value={profile?.businessName || profile?.username || 'Studio'} />
          <Row label="Service" value={booked.serviceName} />
          <Row label="When" value={`${formatWhen(booked.startAt, zone)} – ${formatTime(booked.endAt, zone)}`} />
          <Row label="Time zone" value={zoneCaption(zone, new Date(booked.startAt))} />
          <Row label="Price" value={money(booked.price)} />
          <Row label="Duration" value={minutes(booked.durationMinutes)} />
          <Row label="Status" value={statusLabel(booked.status)} />
        </dl>
        <div className="mt-4">
          <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
            Add a reference photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                void addReference(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </label>
          <ProgressBar ratio={uploadRatio} />
          {references.length > 0 ? (
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {references.map((src) => (
                <li key={src}>
                  <img src={src} alt="Reference for this visit" className="aspect-square w-full rounded-2xl object-cover" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="mt-4">
          <Link to={`/client/appointments/${booked.id}`} className="flex min-h-12 items-center justify-center rounded-full bg-[#6e2c3a] text-base font-semibold text-[#f6f0ea]">
            View this visit
          </Link>
        </div>
      </Panel>
    )
  }

  return (
    <Panel title="Book a visit" lede={profile?.businessName || profile?.username || 'Choose a service, a date, and an open time.'}>
      <Progress step={step} />
      <div className="mt-4">
        <Alert message={error} />
      </div>
      {loading ? <div className="mt-4 h-40 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && design ? (
        <div className="mt-4 flex gap-3 rounded-3xl bg-[#fffaf7] p-3">
          {design.url ? <img src={design.url} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <div className="h-20 w-20 rounded-2xl bg-[#f4e4e6]" />}
          <div>
            <p className="font-semibold">{design.name || 'Selected look'}</p>
            <p className="text-sm text-[#6d5b55]">{profile?.businessName || profile?.username || 'Studio'}</p>
            {design.service ? null : <p className="mt-1 text-sm text-[#6d5b55]">This look is not linked to an active service, so the visit is booked by service only.</p>}
          </div>
        </div>
      ) : null}
      {!loading && step === 'service' ? (
        <div className="mt-4">
          {offerings.length === 0 ? <p className="rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm text-[#6d5b55]">This studio has no active services to book.</p> : null}
          <ul className="space-y-2">
            {offerings.map((offering) => (
              <li key={offering.id}>
                <label className="flex min-h-12 items-start gap-3 rounded-2xl bg-[#fffaf7] px-4 py-3">
                  <input
                    type="radio"
                    name="service"
                    className="mt-1 h-5 w-5"
                    checked={serviceId === offering.serviceId}
                    onChange={() => setServiceId(offering.serviceId)}
                  />
                  <span>
                    <span className="block font-semibold">{offering.name}</span>
                    <span className="block text-sm text-[#6d5b55]">
                      {money(offering.price)} · {minutes(offering.durationMinutes)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <PrimaryButton pending={!selected} onClick={() => setStep('date')}>
              Continue
            </PrimaryButton>
          </div>
        </div>
      ) : null}
      {!loading && step === 'date' ? (
        <div className="mt-4">
          {profile ? <Hours profile={profile} /> : null}
          <label className="mt-4 block text-sm font-semibold" htmlFor="visit-date">
            Date
            <input
              id="visit-date"
              type="date"
              value={date}
              min={todayInZone(zone)}
              onChange={(event) => {
                setDate(event.target.value)
                setStartAt('')
              }}
              className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
            />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setDate((current) => { const today = todayInZone(zone); const next = shiftDate(current, -1); return next < today ? today : next })}>
              Previous day
            </button>
            <button type="button" className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setDate((current) => shiftDate(current, 1))}>
              Next day
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setStep('service')}>
              Back
            </button>
            <PrimaryButton pending={!date} onClick={() => setStep('time')}>
              See open times
            </PrimaryButton>
          </div>
        </div>
      ) : null}
      {!loading && step === 'time' ? (
        <div className="mt-4">
          <p className="text-sm text-[#6d5b55]">{date}</p>
          <p className="mt-1 text-sm font-semibold">{zoneCaption(zone, slotSample(date, chosen?.startAt || day?.availableSlots[0]?.startAt))}</p>
          {typeof day?.bufferMinutes === 'number' && day.bufferMinutes > 0 ? (
            <p className="mt-2 text-sm text-[#6d5b55]">A {day.bufferMinutes} minute cleaning buffer is kept around each visit.</p>
          ) : null}
          {slotsLoading ? <div className="mt-3 h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
          {!slotsLoading && day?.closed === 'holiday' ? <p className="mt-3 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm">The studio is closed for a holiday.</p> : null}
          {!slotsLoading && day?.closed === 'vacation' ? <p className="mt-3 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm">The studio is closed for a vacation.</p> : null}
          {!slotsLoading && day && !day.closed && day.availableSlots.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm">No open times on this date.</p>
          ) : null}
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {day?.availableSlots.map((slot) => (
              <li key={slot.startAt}>
                <button
                  type="button"
                  aria-pressed={startAt === slot.startAt}
                  onClick={() => setStartAt(slot.startAt)}
                  className={`min-h-11 w-full rounded-full text-sm font-semibold ${startAt === slot.startAt ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#c48b93] text-[#6e2c3a]'}`}
                >
                  {formatTime(slot.startAt, zone)}
                </button>
              </li>
            ))}
          </ul>
          {price !== undefined && duration !== undefined ? (
            <p className="mt-3 text-sm font-semibold">{money(price)} · {minutes(duration)}</p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setStep('date')}>
              Back
            </button>
            <PrimaryButton pending={!chosen} onClick={() => setStep('review')}>
              Review
            </PrimaryButton>
          </div>
        </div>
      ) : null}
      {!loading && step === 'review' && (!selected || !chosen) ? (
        <div className="mt-4">
          <p className="rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm">That time is no longer open. Choose another.</p>
          <div className="mt-3">
            <button type="button" className="min-h-12 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setStep('time')}>
              See open times
            </button>
          </div>
        </div>
      ) : null}
      {!loading && step === 'review' && selected && chosen ? (
        <div className="mt-4">
          <dl className="space-y-2 rounded-3xl bg-[#fffaf7] px-4 py-4 text-sm">
            <Row label="Studio" value={profile?.businessName || profile?.username || 'Studio'} />
            <Row label="Look" value={linkedDesignId(design, selected.serviceId) ? design?.name || 'Selected look' : 'No look attached'} />
            <Row label="Service" value={selected.name} />
            <Row label="When" value={formatWhen(chosen.startAt, zone)} />
            <Row label="Time zone" value={zoneCaption(zone, new Date(chosen.startAt))} />
            <Row label="Price" value={money(price ?? selected.price)} />
            <Row label="Duration" value={minutes(duration ?? selected.durationMinutes)} />
          </dl>
          {slotsLoading ? <p className="mt-3 text-sm text-[#6d5b55]">Checking this time is still open…</p> : null}
          <label className="mt-4 block text-sm font-semibold" htmlFor="visit-notes">
            Notes
            <textarea
              id="visit-notes"
              value={notes}
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3"
            />
          </label>
          <label className="mt-4 flex min-h-11 items-start gap-3 text-sm leading-5">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            I want to request this time. The studio still has to confirm it.
          </label>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]" onClick={() => setStep('time')}>
              Back
            </button>
            <RequestAppointmentButton pending={pending} ready={confirmed && !slotsLoading} onClick={() => void book()} />
          </div>
        </div>
      ) : null}
    </Panel>
  )
}

function Progress({ step }: { step: Step }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Booking progress">
      {steps.map((item, index) => {
        const current = item.id === step
        const done = steps.findIndex((entry) => entry.id === step) > index
        return (
          <li key={item.id} aria-current={current ? 'step' : undefined} className={`rounded-full px-2 py-2 text-center text-xs font-semibold ${current || done ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'bg-[#fffaf7] text-[#6d5b55]'}`}>
            {item.label}
          </li>
        )
      })}
    </ol>
  )
}

function Hours({ profile }: { profile: TechnicianProfile }) {
  const lines = hourSummary(profile.workingHours)
  return (
    <div className="rounded-3xl bg-[#fffaf7] px-4 py-3">
      <p className="text-sm font-semibold">Studio hours{profile.timeZone ? ` · ${profile.timeZone}` : ''}</p>
      <ul className="mt-2 space-y-1 text-sm text-[#6d5b55]">
        {lines.map((line) => (
          <li key={line.day} className="flex justify-between gap-3">
            <span>{line.day}</span>
            <span>{line.label}</span>
          </li>
        ))}
      </ul>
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

function statusSentence(status: string): string {
  if (status === 'PENDING') return 'Pending. The studio has not confirmed this visit yet.'
  if (status === 'CONFIRMED') return 'Confirmed.'
  return `Saved with status ${statusLabel(status)}.`
}

function linkedDesignId(design: PublicDesign | null, serviceId: string): string | undefined {
  if (!design?.service || design.service.serviceId !== serviceId || design.service.isActive === false) return undefined
  return design.id
}

async function findTechnician(userId: string): Promise<TechnicianProfile | null> {
  for (let page = 1; page <= 8; page += 1) {
    const result = await listTechnicians(page)
    const match = result.data.find((item) => item.userId === userId)
    if (match && isProfileId(match)) {
      return authorizedJson<TechnicianProfile>('GET', `/nail-tech-profile/${encodeURIComponent(match.id)}`)
    }
    if (page >= result.totalPages) break
  }
  return null
}

function isProfileId(technician: PublicTechnician): boolean {
  return technician.id !== technician.userId
}

function listOfferings(techUserId: string): Promise<Offering[]> {
  return authorizedJson<Offering[]>('GET', `/services/technician?techId=${encodeURIComponent(techUserId)}`)
}
