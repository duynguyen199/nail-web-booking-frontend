import { useEffect, useState } from 'react'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { imageContent, imageThumbnail } from '../client/api'
import { listAppointmentReferences, uploadAppointmentReference } from './api'
import { ProgressBar } from '../client/ui'
import { MAX_IMAGE_BYTES, type StoredImage } from '../client/types'

type Photo = { id: string; src: string }

export function AppointmentReferences({
  appointmentId,
  allowUpload,
}: {
  appointmentId: string
  allowUpload: boolean
}) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const created: string[] = []
    setLoading(true)
    setError(null)
    listAppointmentReferences(appointmentId)
      .then(async (images) => {
        const next: Photo[] = []
        for (const image of images) {
          const blob = await imageThumbnail(image.id)
          const src = URL.createObjectURL(blob)
          if (!active) {
            URL.revokeObjectURL(src)
            continue
          }
          created.push(src)
          next.push({ id: image.id, src })
        }
        if (active) setPhotos(next)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setPhotos([])
        const status = reason instanceof AuthApiError ? reason.status : 0
        setError(status === 403 ? 'These reference photos are private.' : authErrorMessage(reason, 'Reference photos could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      for (const src of created) URL.revokeObjectURL(src)
      setPreview((current) => {
        if (current) URL.revokeObjectURL(current)
        return null
      })
    }
  }, [appointmentId, reloadKey])

  async function add(file: File | undefined) {
    if (!file || !allowUpload) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setError('Use a JPEG, PNG, or WebP photo up to 5 MB.')
      return
    }
    setError(null)
    setRatio(0)
    try {
      await uploadAppointmentReference(appointmentId, file, setRatio)
      setReloadKey((current) => current + 1)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The reference photo could not be added.'))
    } finally {
      setRatio(null)
    }
  }

  async function openPreview(image: StoredImage['id']) {
    setError(null)
    try {
      const blob = await imageContent(image)
      const src = URL.createObjectURL(blob)
      setPreview((current) => {
        if (current) URL.revokeObjectURL(current)
        return src
      })
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'This photo could not be opened.'))
    }
  }

  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold">Reference photos</h3>
      {loading ? <div className="mt-2 h-24 animate-pulse rounded-2xl bg-[#f4e4e6]" aria-busy="true" /> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-[#6e2c3a]">{error}</p> : null}
      {!loading && !error && photos.length === 0 ? <p className="mt-2 text-sm text-[#6d5b55]">No reference photos on this visit.</p> : null}
      {photos.length > 0 ? (
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <li key={photo.id}>
              <button type="button" onClick={() => void openPreview(photo.id)} className="block w-full">
                <img src={photo.src} alt="Reference for this visit" className="aspect-square w-full rounded-2xl object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {allowUpload ? (
        <label className="mt-3 flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
          Add a reference photo
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void add(event.target.files?.[0]); event.target.value = '' }} />
        </label>
      ) : null}
      <ProgressBar ratio={ratio} />
      {preview ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#2c211c]/70 p-4" role="dialog" aria-modal="true" aria-label="Reference photo">
          <button type="button" className="absolute inset-0" aria-label="Close photo" onClick={() => setPreview((current) => { if (current) URL.revokeObjectURL(current); return null })} />
          <img src={preview} alt="Larger reference photo" className="relative z-10 max-h-[80dvh] max-w-full rounded-3xl object-contain" />
        </div>
      ) : null}
    </div>
  )
}
