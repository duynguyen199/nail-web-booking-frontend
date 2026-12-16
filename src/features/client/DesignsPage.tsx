import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { addFavorite, getClientProfile, listDesigns, removeFavorite } from './api'
import { designImage, minutes, money } from './format'
import { Alert, Panel } from './ui'
import type { PublicDesign } from './types'

export function DesignsPage() {
  const { techUserId = '' } = useParams()
  const [designs, setDesigns] = useState<PublicDesign[]>([])
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([listDesigns(techUserId), getClientProfile()])
      .then(([photos, profile]) => {
        if (!active) return
        setDesigns(photos)
        setSaved(new Set(profile.favoriteDesigns.map((item) => item.id)))
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(authErrorMessage(reason, 'Designs could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [techUserId])

  async function toggle(design: PublicDesign) {
    setError(null)
    setBusyId(design.id)
    try {
      const profile = saved.has(design.id) ? await removeFavorite(design.id) : await addFavorite(design.id)
      setSaved(new Set(profile.favoriteDesigns.map((item) => item.id)))
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That design could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel title="Designs" lede="Prices come from the service linked to each photo. Unpriced looks say request a quote.">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/client" className="text-sm font-semibold text-[#6e2c3a] underline decoration-[#c48b93] underline-offset-4">
          All studios
        </Link>
        <Link to={`/client/book?tech=${encodeURIComponent(techUserId)}`} className="flex min-h-11 items-center rounded-full bg-[#6e2c3a] px-4 text-sm font-semibold text-[#f6f0ea]">
          Book a service
        </Link>
      </div>
      <div className="mt-4">
        <Alert message={error} />
      </div>
      {loading ? <p className="mt-4 text-[#6d5b55]">Loading designs…</p> : null}
      {!loading && designs.length === 0 ? (
        <p className="mt-4 text-sm text-[#6d5b55]">This studio has no published designs.</p>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {designs.map((design) => {
          const service = design.service
          const priced =
            service &&
            service.isActive !== false &&
            service.name.trim() &&
            Number.isFinite(service.price) &&
            service.price >= 0 &&
            Number.isFinite(service.durationMinutes) &&
            service.durationMinutes > 0
          const isSaved = saved.has(design.id)
          return (
            <li key={design.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
              <img src={designImage(design)} alt="" className="aspect-square w-full object-cover" />
              <div className="px-3 py-3">
                <p className="min-h-10 text-sm font-semibold leading-5 text-[#2c211c]">
                  {priced ? service.name : 'Request a quote'}
                </p>
                {priced ? (
                  <p className="text-sm text-[#6d5b55]">
                    {money(service.price)} · {minutes(service.durationMinutes)}
                  </p>
                ) : null}
                {priced ? (
                  <Link
                    to={`/client/book?tech=${encodeURIComponent(techUserId)}&design=${encodeURIComponent(design.id)}`}
                    className="mt-2 flex min-h-11 items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea]"
                  >
                    Book this look
                  </Link>
                ) : null}
                <button
                  type="button"
                  disabled={busyId === design.id}
                  onClick={() => {
                    void toggle(design)
                  }}
                  className="mt-2 min-h-11 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                >
                  {busyId === design.id ? 'Saving…' : isSaved ? 'Saved' : 'Save look'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
