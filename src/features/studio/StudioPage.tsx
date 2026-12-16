import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { errorMessage, isStudioNotFound, useStudio } from './api'
import { StudioShell } from './Shell'
import type { PortfolioImage } from './types'

export default function StudioPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const studioQuery = useStudio(slug)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [trackedSlug, setTrackedSlug] = useState(slug)
  const [failedIds, setFailedIds] = useState<Record<string, true>>({})

  if (trackedSlug !== slug) {
    setTrackedSlug(slug)
    setSelectedId(null)
    setFailedIds({})
  }

  const username = studioQuery.data?.profile.user.username

  useEffect(() => {
    if (!username) return
    const previous = document.title
    document.title = username
    return () => {
      document.title = previous
    }
  }, [username])

  if (studioQuery.isPending) {
    return (
      <StudioShell>
        <p className="text-[#6d564b]">Loading designs…</p>
      </StudioShell>
    )
  }

  if (studioQuery.isError || !studioQuery.data) {
    return (
      <StudioShell>
        <h1 className="text-3xl font-bold">Studio unavailable</h1>
        <p className="mt-3 text-[#6d564b]" role="alert">
          {isStudioNotFound(studioQuery.error)
            ? 'This studio link is not available.'
            : errorMessage(studioQuery.error, "We couldn't load this studio.")}
        </p>
        {!isStudioNotFound(studioQuery.error) ? (
          <button
            type="button"
            className="mt-6 h-12 rounded-full bg-[#2c211c] px-5 font-bold text-white"
            onClick={() => void studioQuery.refetch()}
          >
            Try again
          </button>
        ) : null}
      </StudioShell>
    )
  }

  const { profile, photos } = studioQuery.data
  const selected = photos.find((photo) => photo.id === selectedId) ?? null

  return (
    <StudioShell>
      <header>
        <p className="text-sm font-bold tracking-wide text-[#8a6a5a]">Studio</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{profile.user.username}</h1>
        {profile.bio ? <p className="mt-2 leading-relaxed text-[#6d564b]">{profile.bio}</p> : null}
        {studioQuery.data.sample ? (
          <p className="mt-2 text-sm font-semibold text-[#8a6a5a]">Sample designs</p>
        ) : null}
      </header>

      <h2 className="mt-8 text-sm font-bold">Designs</h2>
      {photos.length === 0 ? (
        <p className="mt-3 text-[#6d564b]">No designs in this studio yet.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3" data-testid="studio-gallery">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <DesignTile
                photo={photo}
                index={index}
                selected={photo.id === selected?.id}
                failed={Boolean(failedIds[photo.id])}
                onSelect={() => setSelectedId(photo.id)}
                onError={() => setFailedIds((current) => ({ ...current, [photo.id]: true }))}
              />
            </li>
          ))}
        </ul>
      )}

      {photos.length > 0 ? <div className="h-24" aria-hidden="true" /> : null}

      {photos.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[#eadfd6] bg-[#f3ebe4]/95">
          <div
            className="mx-auto w-full max-w-[32rem] px-4 pt-3"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <button
              type="button"
              data-testid="book-this-look"
              disabled={!selected}
              onClick={() => {
                if (!selected) return
                navigate(
                  `/client/book?tech=${encodeURIComponent(profile.user.id)}&design=${encodeURIComponent(selected.id)}`,
                )
              }}
              className="h-12 w-full rounded-full bg-[#9a3f45] text-base font-bold text-white disabled:bg-[#d7c7c0]"
            >
              Book this look
            </button>
          </div>
        </div>
      ) : null}
    </StudioShell>
  )
}

function DesignTile({
  photo,
  index,
  selected,
  failed,
  onSelect,
  onError,
}: {
  photo: PortfolioImage
  index: number
  selected: boolean
  failed: boolean
  onSelect: () => void
  onError: () => void
}) {
  const label = `Nail design ${index + 1}`
  return (
    <button
      type="button"
      data-testid="design-photo"
      aria-pressed={selected}
      aria-label={selected ? `${label}, selected` : label}
      onClick={onSelect}
      className={`relative aspect-square w-full overflow-hidden rounded-2xl border-2 bg-[#eadfd4] ${
        selected ? 'border-[#9a3f45]' : 'border-transparent'
      }`}
    >
      {photo.url && !failed ? (
        <img
          src={photo.url}
          alt=""
          className="h-full w-full object-cover"
          onError={onError}
        />
      ) : (
        <span className="flex h-full items-center justify-center px-3 text-sm font-semibold text-[#6d564b]">
          Photo unavailable
        </span>
      )}
      {selected ? (
        <span className="absolute top-2 right-2 rounded-full bg-[#9a3f45] px-2 py-1 text-xs font-bold text-white">
          Selected
        </span>
      ) : null}
    </button>
  )
}
