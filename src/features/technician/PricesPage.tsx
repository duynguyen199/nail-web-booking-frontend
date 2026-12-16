import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { money, minutes } from '../client/format'
import { createOffering, listCatalog, listOfferings, removeOffering, updateOffering } from './api'
import { Alert, Notice, Panel, PrimaryButton } from './ui'
import type { CatalogService, TechnicianOffering } from './types'

export function PricesPage() {
  const { user } = useAuth()
  const confirm = useConfirm()
  const [catalog, setCatalog] = useState<CatalogService[]>([])
  const [offerings, setOfferings] = useState<TechnicianOffering[]>([])
  const [drafts, setDrafts] = useState<Record<string, { price: string; duration: string }>>({})
  const [loading, setLoading] = useState(true)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([listCatalog(), listOfferings(user.id)])
      .then(([services, priced]) => {
        if (!active) return
        setCatalog(services)
        setOfferings(priced)
        setDrafts(
          Object.fromEntries(
            services.map((service) => {
              const offering = priced.find((item) => item.serviceId === service.id)
              return [
                service.id,
                {
                  price: String(offering?.price ?? service.price),
                  duration: String(offering?.durationMinutes ?? service.durationMinutes),
                },
              ]
            }),
          ),
        )
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Prices could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  async function onSave(service: CatalogService) {
    const draft = drafts[service.id]
    const price = Number(draft?.price)
    const duration = Number(draft?.duration)
    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a price of 0 or more.')
      return
    }
    if (!Number.isInteger(duration) || duration < 1) {
      setError('Duration must be a whole number of minutes, at least 1.')
      return
    }
    setError(null)
    setSavedId(null)
    setPendingId(service.id)
    try {
      const created = await createOffering({ serviceId: service.id, price, durationMinutes: duration })
      setOfferings((current) => [...current, created])
      setSavedId(service.id)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The price could not be saved.'))
    } finally {
      setPendingId(null)
    }
  }

  async function onUpdate(offeringId: string, serviceId: string) {
    const draft = drafts[serviceId]
    const price = Number(draft?.price)
    const duration = Number(draft?.duration)
    if (!Number.isFinite(price) || price < 0) {
      setError('Enter a price of 0 or more.')
      return
    }
    if (!Number.isInteger(duration) || duration < 1) {
      setError('Duration must be a whole number of minutes, at least 1.')
      return
    }
    setError(null)
    setPendingId(offeringId)
    try {
      const updated = await updateOffering(offeringId, { price, durationMinutes: duration })
      setOfferings((current) => current.map((item) => (item.id === offeringId ? updated : item)))
      setSavedId(serviceId)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The price could not be updated.'))
    } finally {
      setPendingId(null)
    }
  }

  async function onActive(offeringId: string, isActive: boolean) {
    setPendingId(offeringId)
    setError(null)
    try {
      const updated = await updateOffering(offeringId, { isActive })
      setOfferings((current) => current.map((item) => (item.id === offeringId ? updated : item)))
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That offering could not be updated.'))
    } finally {
      setPendingId(null)
    }
  }

  async function onRemove(offeringId: string) {
    const accepted = await confirm({
      title: 'Remove this offering?',
      body: 'New bookings cannot use it. Appointments already booked keep their price, duration, and service name.',
      confirmLabel: 'Remove offering',
    })
    if (!accepted) return
    setPendingId(offeringId)
    setError(null)
    try {
      await removeOffering(offeringId)
      setOfferings((current) => current.filter((item) => item.id !== offeringId))
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That offering could not be removed.'))
    } finally {
      setPendingId(null)
    }
  }

  if (loading) {
    return (
      <Panel title="Services">
        <p className="text-[#6d5b55]">Loading prices…</p>
      </Panel>
    )
  }

  return (
    <Panel title="Services" lede="Set your own price and duration. Changing them does not rewrite appointments that are already booked.">
      <Alert message={error} />
      <Notice>A saved price stays with that service.</Notice>
      {catalog.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No services are available to price yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {catalog.map((service) => {
          const offering = offerings.find((item) => item.serviceId === service.id)
          const draft = drafts[service.id] ?? { price: '', duration: '' }
          return (
            <li key={service.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="text-base font-semibold">{service.name}</p>
              {service.description ? <p className="mt-1 text-sm leading-5 text-[#6d5b55]">{service.description}</p> : null}
              {!service.isActive ? <p className="mt-2 text-sm text-[#6d5b55]">This catalog service is not available.</p> : null}
              {offering ? (
                <div className="mt-3">
                  <p className="text-sm font-semibold text-[#6e2c3a]">
                    Your price {money(offering.price)} · {minutes(offering.durationMinutes)}
                    {offering.isActive ? '' : ' · inactive'}
                  </p>
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`price-${service.id}`}>
                    Your price (USD)
                    <input
                      id={`price-${service.id}`}
                      inputMode="decimal"
                      value={draft.price}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [service.id]: { ...draft, price: event.target.value } }))
                      }
                      className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
                    />
                  </label>
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`duration-${service.id}`}>
                    Your duration (minutes)
                    <input
                      id={`duration-${service.id}`}
                      inputMode="numeric"
                      value={draft.duration}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [service.id]: { ...draft, duration: event.target.value } }))
                      }
                      className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
                    />
                  </label>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <PrimaryButton pending={pendingId === offering.id} onClick={() => void onUpdate(offering.id, service.id)}>
                      {pendingId === offering.id ? 'Saving…' : 'Update price'}
                    </PrimaryButton>
                    <button
                      type="button"
                      disabled={pendingId === offering.id}
                      onClick={() => void onActive(offering.id, !offering.isActive)}
                      className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                    >
                      {offering.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      disabled={pendingId === offering.id}
                      onClick={() => void onRemove(offering.id)}
                      className="min-h-12 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </div>
                  {savedId === service.id ? (
                    <div className="mt-3">
                      <Notice>Saved. Booked appointments keep their earlier price.</Notice>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {service.isActive && !offering ? (
                <div className="mt-3">
                  <label className="block text-sm font-semibold" htmlFor={`price-${service.id}`}>
                    Your price (USD)
                    <input
                      id={`price-${service.id}`}
                      inputMode="decimal"
                      value={draft.price}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [service.id]: { ...draft, price: event.target.value } }))
                      }
                      className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
                    />
                  </label>
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`duration-${service.id}`}>
                    Your duration (minutes)
                    <input
                      id={`duration-${service.id}`}
                      inputMode="numeric"
                      value={draft.duration}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [service.id]: { ...draft, duration: event.target.value } }))
                      }
                      className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
                    />
                  </label>
                  <div className="mt-3">
                    <PrimaryButton pending={pendingId === service.id} onClick={() => void onSave(service)}>
                      {pendingId === service.id ? 'Saving…' : 'Save price'}
                    </PrimaryButton>
                  </div>
                  {savedId === service.id ? (
                    <div className="mt-3">
                      <Notice>Saved.</Notice>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
