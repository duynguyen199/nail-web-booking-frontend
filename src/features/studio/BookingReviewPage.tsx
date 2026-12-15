import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { errorMessage, isStudioNotFound, useStudio } from './api'
import { formatDuration, formatPrice } from './format'
import { StudioShell } from './Shell'

export default function BookingReviewPage() {
  const { slug = '', designId = '' } = useParams()
  const studioQuery = useStudio(slug)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [trackedDesign, setTrackedDesign] = useState(designId)
  const [imageFailed, setImageFailed] = useState(false)

  if (trackedDesign !== designId) {
    setTrackedDesign(designId)
    setServiceId(null)
    setImageFailed(false)
  }

  const username = studioQuery.data?.profile.user.username

  useEffect(() => {
    if (!username) return
    const previous = document.title
    document.title = `${username} · Booking review`
    return () => {
      document.title = previous
    }
  }, [username])

  if (studioQuery.isPending) {
    return (
      <StudioShell>
        <p className="text-[#6d564b]">Loading this look…</p>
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
      </StudioShell>
    )
  }

  const { profile, photos, services } = studioQuery.data
  const design = photos.find((photo) => photo.id === designId)
  const service = services.find((item) => item.id === serviceId) ?? services[0] ?? null

  if (!design) {
    return (
      <StudioShell>
        <BackLink slug={slug} />
        <h1 className="mt-6 text-3xl font-bold">Design unavailable</h1>
        <p className="mt-3 text-[#6d564b]">That design is no longer in this studio.</p>
      </StudioShell>
    )
  }

  return (
    <StudioShell>
      <div data-testid="booking-review">
        <BackLink slug={slug} />
        <p className="mt-6 text-sm font-bold tracking-wide text-[#8a6a5a]">Booking review</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Selected design</h1>
        <p className="mt-2 text-[#6d564b]">{profile.user.username}</p>

        <div className="mt-5 overflow-hidden rounded-3xl bg-[#eadfd4]">
          {design.url && !imageFailed ? (
            <img
              src={design.url}
              alt="Selected nail design"
              className="aspect-[4/5] w-full object-cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex aspect-[4/5] items-center justify-center px-6 text-center font-semibold text-[#6d564b]">
              Photo unavailable
            </div>
          )}
        </div>

        {services.length > 1 ? (
          <fieldset className="mt-6">
            <legend className="text-sm font-bold">Service</legend>
            <div className="mt-3 flex flex-col gap-2">
              {services.map((item) => {
                const selected = item.id === service?.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setServiceId(item.id)}
                    className={`rounded-2xl border px-4 py-3 text-left font-semibold ${
                      selected
                        ? 'border-[#9a3f45] bg-white text-[#2c211c]'
                        : 'border-[#eadfd6] bg-white/60 text-[#6d564b]'
                    }`}
                  >
                    {item.name}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ) : null}

        {service ? (
          <dl className="mt-6 space-y-4 rounded-3xl bg-white p-5">
            <div>
              <dt className="text-sm font-bold text-[#8a6a5a]">Service</dt>
              <dd className="mt-1 text-lg font-bold" data-testid="review-service">
                {service.name}
              </dd>
              {service.description ? (
                <dd className="mt-1 text-sm leading-relaxed text-[#6d564b]">{service.description}</dd>
              ) : null}
            </div>
            <div>
              <dt className="text-sm font-bold text-[#8a6a5a]">Price</dt>
              <dd className="mt-1 text-lg font-bold" data-testid="review-price">
                {formatPrice(service.price)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-[#8a6a5a]">Duration</dt>
              <dd className="mt-1 text-lg font-bold" data-testid="review-duration">
                {formatDuration(service.durationMinutes)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-6 text-[#6d564b]" role="status">
            A price for this look is not listed yet.
          </p>
        )}
      </div>
    </StudioShell>
  )
}

function BackLink({ slug }: { slug: string }) {
  return (
    <Link
      to={`/studio/${encodeURIComponent(slug)}`}
      className="text-sm font-bold text-[#9a3f45] underline-offset-4 hover:underline"
    >
      Designs
    </Link>
  )
}
