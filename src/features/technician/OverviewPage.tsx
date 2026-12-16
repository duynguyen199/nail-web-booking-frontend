import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { getMyTechnician } from './api'
import { approvalCopy } from './studio'
import { Alert, Notice, Panel } from './ui'
import type { TechnicianProfile } from './types'

export function OverviewPage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<TechnicianProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    getMyTechnician()
      .then((next) => {
        if (active) setProfile(next)
      })
      .catch((reason: unknown) => {
        if (!active) return
        if (reason instanceof AuthApiError && reason.status === 404) return
        setError(authErrorMessage(reason, 'Your studio could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  if (loading) {
    return (
      <Panel title="Overview">
        <div className="h-24 animate-pulse rounded-3xl bg-[#f4e4e6]" />
      </Panel>
    )
  }

  const status = approvalCopy(profile?.technicianStatus ?? user?.technicianStatus ?? null)
  const sharePath = profile?.username ? `${window.location.origin}/studio/${profile.username}` : ''

  return (
    <Panel title="Overview" lede="What clients can see about your studio.">
      <Alert message={error} />
      <Notice>
        <span className="font-semibold">{status.title}.</span> {status.detail}
      </Notice>
      {profile ? (
        <div className="mt-4 overflow-hidden rounded-3xl bg-[#fffaf7]">
          {profile.coverImageUrl ? <img src={profile.coverImageUrl} alt="" className="h-36 w-full object-cover" /> : <div className="h-24 bg-[#f4e4e6]" />}
          <div className="px-4 py-4">
            <h2 className="text-xl font-bold">{profile.businessName || profile.username}</h2>
            <p className="mt-1 text-sm text-[#6d5b55]">
              {[profile.location, profile.yearOfExp ? `${profile.yearOfExp} years` : null].filter(Boolean).join(' · ') || 'Location not added'}
            </p>
            {profile.specialties.length > 0 ? <p className="mt-2 text-sm text-[#6e2c3a]">{profile.specialties.join(' · ')}</p> : null}
            {Number.isFinite(profile.ratingAvg) ? <p className="mt-2 text-sm">Rating on file: {profile.ratingAvg}</p> : null}
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          Create your studio before clients can find you.
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2">
        <Link to="/technician/studio" className="flex min-h-12 items-center justify-center rounded-full bg-[#6e2c3a] px-4 font-semibold text-[#f6f0ea]">
          Edit studio
        </Link>
        {sharePath && status.title === 'Approved' ? (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(sharePath).then(() => setCopied(true)).catch(() => setCopied(false))
            }}
            className="min-h-12 rounded-full border border-[#c48b93] font-semibold text-[#6e2c3a]"
          >
            {copied ? 'Link copied' : 'Copy studio link'}
          </button>
        ) : null}
        {sharePath ? (
          <Link to={`/studio/${profile?.username}`} className="flex min-h-12 items-center justify-center text-sm font-semibold text-[#6e2c3a] underline">
            Preview public studio
          </Link>
        ) : null}
      </div>
    </Panel>
  )
}
