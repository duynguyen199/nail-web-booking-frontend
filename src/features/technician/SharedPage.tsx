import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { imageThumbnail } from '../client/api'
import { listSharedInspiration } from './api'
import { Alert, Panel, PrimaryButton } from './ui'

type Preview = { id: string; src: string }

export function SharedPage() {
  const [photos, setPhotos] = useState<Preview[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listSharedInspiration(page)
      .then(async (result) => {
        if (!active) return
        setTotalPages(result.totalPages || 1)
        const loaded = await Promise.all(
          result.data.map(async (image) => {
            const blob = await imageThumbnail(image.id)
            return { id: image.id, src: URL.createObjectURL(blob) }
          }),
        )
        if (!active) {
          loaded.forEach((photo) => URL.revokeObjectURL(photo.src))
          return
        }
        setPhotos((current) => {
          current.forEach((photo) => URL.revokeObjectURL(photo.src))
          return loaded
        })
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Shared photos could not be loaded.'))
      })
    return () => {
      active = false
    }
  }, [page])

  return (
    <Panel title="Shared photos" lede="Clients chose to share these private photos with you. They are not public.">
      <Alert message={error} />
      {photos.length === 0 && !error ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">No client has shared a photo with you yet.</p>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {photos.map((photo) => (
          <li key={photo.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
            <img src={photo.src} alt="" className="aspect-square w-full object-cover" />
          </li>
        ))}
      </ul>
      {page < totalPages ? (
        <div className="mt-4">
          <PrimaryButton onClick={() => setPage((current) => current + 1)}>Next page</PrimaryButton>
        </div>
      ) : null}
    </Panel>
  )
}
