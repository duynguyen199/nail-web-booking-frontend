import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { getClientProfile, removeFavorite } from './api'
import { Alert, Panel } from './ui'
import type { FavoriteDesign } from './types'

export function SavedPage() {
  const [designs, setDesigns] = useState<FavoriteDesign[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getClientProfile()
      .then((profile) => {
        if (active) setDesigns(profile.favoriteDesigns)
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Saved looks could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function unsave(designId: string) {
    setBusyId(designId)
    setError(null)
    try {
      const profile = await removeFavorite(designId)
      setDesigns(profile.favoriteDesigns)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That look could not be removed.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel title="Saved looks" lede="Favorites stay on your account and come back after a refresh.">
      <Alert message={error} />
      {loading ? <p className="text-[#6d5b55]">Loading saved looks…</p> : null}
      {!loading && designs.length === 0 ? (
        <p className="rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          You have not saved a look yet. <Link to="/client" className="font-semibold text-[#6e2c3a]">Explore studios</Link>
        </p>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {designs.map((design) => (
          <li key={design.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
            <img src={design.url} alt="" className="aspect-square w-full object-cover" />
            <div className="px-3 py-3">
              <Link
                to={`/client/book?tech=${encodeURIComponent(design.techId)}&design=${encodeURIComponent(design.id)}`}
                className="flex min-h-11 items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea]"
              >
                Book this look
              </Link>
              <button
                type="button"
                disabled={busyId === design.id}
                onClick={() => {
                  void unsave(design.id)
                }}
                className="mt-2 min-h-11 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
              >
                {busyId === design.id ? 'Removing…' : 'Remove'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
