import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { money, minutes } from '../client/format'
import { createOffering, listCatalog, listOfferings } from './api'
import { Alert, Notice, Panel, PrimaryButton } from './ui'
import type { CatalogService, TechnicianOffering } from './types'

export function PricesPage() {
  const { user } = useAuth()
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
            services.map((service) => [
              service.id,
              { price: String(service.price), duration: String(service.durationMinutes) },
            ]),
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

  if (loading) {
    return (
      <Panel title="Prices">
        <p className="text-[#6d5b55]">Loading prices…</p>
      </Panel>
    )
  }

  return (
    <Panel title="Prices" lede="Set your own price and duration for a catalog service. These are not the catalog defaults.">
      <Alert message={error} />
      <Notice>A price can be saved once. The API has no way to change or remove it afterward.</Notice>
      {catalog.length === 0 ? (
        <p className="mt-4 text-sm text-[#6d5b55]">No catalog services yet. A technician cannot create one.</p>
      ) : null}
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
                <p className="mt-2 text-sm font-semibold text-[#6e2c3a]">
                  Your price {money(offering.price)} · {minutes(offering.durationMinutes)}
                  {!offering.isActive ? ' · inactive' : ''}
                </p>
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
