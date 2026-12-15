import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { listTechnicians } from './api'
import { Alert, Panel, PrimaryButton } from './ui'
import type { PublicTechnician } from './types'

export function ExplorePage() {
  const [techs, setTechs] = useState<PublicTechnician[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listTechnicians(page)
      .then((result) => {
        if (!active) return
        setTechs((current) => (page === 1 ? result.data : [...current, ...result.data]))
        setTotalPages(result.totalPages)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(authErrorMessage(reason, 'Studios could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page])

  return (
    <Panel title="Explore" lede="Approved nail technicians and the designs they have published.">
      <Alert message={error} />
      {loading && techs.length === 0 ? <p className="text-[#6d5b55]">Loading studios…</p> : null}
      {!loading && techs.length === 0 && !error ? (
        <p className="rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          No approved studios are public yet.
        </p>
      ) : null}
      <ul className="mt-4 grid grid-cols-1 gap-3">
        {techs.map((tech) => {
          const photo = tech.coverImageUrl || tech.profilePictureUrl || tech.portfolio[0]?.url
          return (
            <li key={tech.id}>
              <Link
                to={`/client/technicians/${tech.userId}`}
                className="block overflow-hidden rounded-3xl bg-[#fffaf7] shadow-[0_10px_28px_rgba(110,44,58,0.06)]"
              >
                {photo ? (
                  <img src={photo} alt="" className="h-44 w-full object-cover" />
                ) : (
                  <div className="h-44 bg-[#f4e4e6]" />
                )}
                <div className="px-4 py-3">
                  <h2 className="text-lg font-bold">{tech.businessName || tech.username}</h2>
                  <p className="text-sm text-[#6d5b55]">
                    {[tech.location, tech.yearOfExp ? `${tech.yearOfExp} years` : null]
                      .filter(Boolean)
                      .join(' · ') || tech.username}
                  </p>
                  {tech.specialties.length > 0 ? (
                    <p className="mt-1 text-sm text-[#6e2c3a]">{tech.specialties.slice(0, 3).join(' · ')}</p>
                  ) : null}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
      {page < totalPages ? (
        <div className="mt-4">
          <PrimaryButton
            pending={loading}
            onClick={() => {
              setLoading(true)
              setPage((current) => current + 1)
            }}
          >
            {loading ? 'Loading…' : 'Show more'}
          </PrimaryButton>
        </div>
      ) : null}
    </Panel>
  )
}
