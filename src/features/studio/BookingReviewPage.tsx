import { Navigate, useParams } from 'react-router-dom'
import { errorMessage, isStudioNotFound, useStudio } from './api'
import { StudioShell } from './Shell'

export default function BookingReviewPage() {
  const { slug = '', designId = '' } = useParams()
  const studioQuery = useStudio(slug)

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

  const techId = studioQuery.data.profile.user.id
  return <Navigate to={`/client/book?tech=${encodeURIComponent(techId)}&design=${encodeURIComponent(designId)}`} replace />
}
