import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { addFavorite, getClientProfile, listDesigns, listTechnicians, removeFavorite } from './api'
import { minutes, money } from './format'
import { designVisible, type GalleryFilters, type GalleryItem, type PriceBand } from './gallery'
import { Alert, Panel, PrimaryButton } from './ui'
import type { PublicTechnician } from './types'

const emptyFilters = { query: '', location: '', price: '' as PriceBand, style: '', duration: '' as const }

export function ExplorePage() {
  const [techs, setTechs] = useState<PublicTechnician[]>([])
  const [items, setItems] = useState<GalleryItem[]>([])
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [filters, setFilters] = useState<GalleryFilters>(emptyFilters)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    listTechnicians(page)
      .then(async (result) => {
        if (!active) return
        setTechs((current) => (page === 1 ? result.data : [...current, ...result.data]))
        setTotalPages(result.totalPages)
        const incoming = await loadLooks(result.data)
        if (!active) return
        setItems((current) => (page === 1 ? incoming : [...current, ...incoming]))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Studios could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page])

  useEffect(() => {
    let active = true
    getClientProfile()
      .then((profile) => {
        if (active) setSaved(new Set(profile.favoriteDesigns.map((design) => design.id)))
      })
      .catch(() => {
        if (active) setSaved(new Set())
      })
    return () => {
      active = false
    }
  }, [])

  const locations = useMemo(
    () => [...new Set(techs.map((tech) => tech.location).filter((value): value is string => Boolean(value)))].sort(),
    [techs],
  )
  const styles = useMemo(
    () => [...new Set(techs.flatMap((tech) => tech.specialties))].sort((a, b) => a.localeCompare(b)),
    [techs],
  )
  const visible = items.filter((item) => designVisible(item, filters))

  async function toggle(item: GalleryItem) {
    setBusyId(item.design.id)
    setError(null)
    setNotice(null)
    try {
      const profile = saved.has(item.design.id) ? await removeFavorite(item.design.id) : await addFavorite(item.design.id)
      setSaved(new Set(profile.favoriteDesigns.map((design) => design.id)))
      setNotice(saved.has(item.design.id) ? 'Removed from your saved looks.' : 'Saved to your looks.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That look could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel title="Explore" lede="Approved studios and the looks they have published.">
      <Alert message={error} />
      {notice ? <p className="mb-3 rounded-2xl bg-[#fffaf7] px-4 py-3 text-sm text-[#6e2c3a]">{notice}</p> : null}
      <label className="block text-sm font-semibold" htmlFor="explore-search">
        Search
        <input
          id="explore-search"
          value={filters.query}
          onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
          placeholder="Look, studio, or city"
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
      </label>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect
          id="explore-location"
          label="Location"
          value={filters.location}
          onChange={(location) => setFilters((current) => ({ ...current, location }))}
          options={locations}
          anyLabel="Any location"
        />
        <FilterSelect
          id="explore-price"
          label="Price"
          value={filters.price}
          onChange={(price) => setFilters((current) => ({ ...current, price: price as PriceBand }))}
          options={[
            ['under-50', 'Under $50'],
            ['50-100', '$50 to $100'],
            ['over-100', 'Over $100'],
            ['quote', 'Request a quote'],
          ]}
          anyLabel="Any price"
        />
        <FilterSelect
          id="explore-style"
          label="Style"
          value={filters.style}
          onChange={(style) => setFilters((current) => ({ ...current, style }))}
          options={styles}
          anyLabel="Any style"
        />
        <FilterSelect
          id="explore-duration"
          label="Duration"
          value={filters.duration}
          onChange={(duration) => setFilters((current) => ({ ...current, duration: duration as '' | 'under-45' | '45-90' | 'over-90' }))}
          options={[
            ['under-45', 'Under 45 min'],
            ['45-90', '45 to 90 min'],
            ['over-90', 'Over 90 min'],
          ]}
          anyLabel="Any duration"
        />
      </div>
      {loading && items.length === 0 ? <div className="mt-4 h-48 animate-pulse rounded-3xl bg-[#f4e4e6]" /> : null}
      {!loading && visible.length === 0 && !error ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          {items.length === 0 ? 'No published looks yet.' : 'No looks match that search.'}
        </p>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {visible.map((item) => {
          const photo = item.design.photos.find((entry) => entry.thumbnailUrl || entry.url)
          const src = photo?.thumbnailUrl || photo?.url || item.design.url
          const priced = item.design.service
          const isSaved = saved.has(item.design.id)
          return (
            <li key={item.design.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
              <Link to={`/client/technicians/${item.technician.userId}`} className="block">
                {src ? (
                  <img src={src} alt="" className="aspect-square w-full object-cover" />
                ) : (
                  <div className="aspect-square bg-[#f4e4e6]" />
                )}
              </Link>
              <div className="px-3 py-3">
                <p className="text-sm font-semibold leading-5">{priced ? priced.name : 'Request a quote'}</p>
                {priced ? (
                  <p className="text-sm text-[#6d5b55]">
                    {money(priced.price)} · {minutes(priced.durationMinutes)}
                  </p>
                ) : null}
                <Link to={`/client/technicians/${item.technician.userId}`} className="mt-1 block text-sm text-[#6e2c3a]">
                  {item.technician.businessName || item.technician.username}
                </Link>
                <Link
                  to={`/studio/${item.technician.username}/book/${item.design.id}`}
                  className="mt-2 flex min-h-11 items-center justify-center rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea]"
                >
                  Book this look
                </Link>
                <button
                  type="button"
                  aria-pressed={isSaved}
                  disabled={busyId === item.design.id}
                  onClick={() => void toggle(item)}
                  className="mt-2 min-h-11 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                >
                  {busyId === item.design.id ? 'Saving…' : isSaved ? 'Saved' : 'Save look'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <h2 className="mt-8 text-lg font-bold text-[#6e2c3a]">Studios</h2>
      {techs.length === 0 && !loading ? <p className="mt-3 text-sm text-[#6d5b55]">No approved studios are public yet.</p> : null}
      <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {techs
          .filter((tech) => !filters.location || tech.location === filters.location)
          .filter((tech) => !filters.style || tech.specialties.some((item) => item.toLowerCase() === filters.style.toLowerCase()))
          .filter((tech) => {
            const query = filters.query.trim().toLowerCase()
            if (!query) return true
            return [tech.businessName, tech.username, tech.location, tech.description, ...tech.specialties]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(query)
          })
          .map((tech) => {
            const photo = tech.coverImageUrl || tech.profilePictureUrl || tech.portfolio[0]?.url
            return (
              <li key={tech.id}>
                <Link to={`/client/technicians/${tech.userId}`} className="block overflow-hidden rounded-3xl bg-[#fffaf7]">
                  {photo ? <img src={photo} alt="" className="h-36 w-full object-cover" /> : <div className="h-36 bg-[#f4e4e6]" />}
                  <div className="px-4 py-3">
                    <h3 className="text-base font-bold">{tech.businessName || tech.username}</h3>
                    <p className="text-sm text-[#6d5b55]">
                      {[tech.location, tech.yearOfExp ? `${tech.yearOfExp} years` : null].filter(Boolean).join(' · ') || tech.username}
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

async function loadLooks(techs: PublicTechnician[]): Promise<GalleryItem[]> {
  const groups = await Promise.all(
    techs.map(async (technician) => {
      try {
        const designs = await listDesigns(technician.userId)
        return designs.map((design) => ({ design, technician }))
      } catch {
        return []
      }
    }),
  )
  return groups.flat()
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  anyLabel,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: string[] | Array<[string, string]>
  anyLabel: string
}) {
  return (
    <label className="block text-sm font-semibold" htmlFor={id}>
      {label}
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-3"
      >
        <option value="">{anyLabel}</option>
        {options.map((option) => {
          const [optionValue, optionLabel] = Array.isArray(option) ? option : [option, option]
          return (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          )
        })}
      </select>
    </label>
  )
}
