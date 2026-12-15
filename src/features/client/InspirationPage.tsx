import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { deleteImage, imageMetadata, imageThumbnail, uploadInspiration } from './api'
import { Alert, Notice, Panel, ProgressBar } from './ui'
import { MAX_IMAGE_BYTES } from './types'

const storageKey = 'nail-booking.inspirationIds'

function readIds(): string[] {
  try {
    const raw = sessionStorage.getItem(storageKey)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function writeIds(ids: string[]) {
  sessionStorage.setItem(storageKey, JSON.stringify(ids))
}

type Preview = { id: string; src: string }

export function InspirationPage() {
  const [photos, setPhotos] = useState<Preview[]>([])
  const [loading, setLoading] = useState(true)
  const [ratio, setRatio] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const urls: string[] = []
    Promise.all(
      readIds().map(async (id) => {
        await imageMetadata(id)
        const blob = await imageThumbnail(id)
        const src = URL.createObjectURL(blob)
        urls.push(src)
        return { id, src }
      }),
    )
      .then((loaded) => {
        if (!active) {
          loaded.forEach((photo) => URL.revokeObjectURL(photo.src))
          return
        }
        setPhotos(loaded)
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'A saved inspiration photo could not be opened.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That photo is larger than 5 MB.')
      return
    }
    setRatio(0)
    try {
      const stored = await uploadInspiration(file, setRatio)
      const blob = await imageThumbnail(stored.id)
      const src = URL.createObjectURL(blob)
      const ids = [stored.id, ...readIds().filter((id) => id !== stored.id)]
      writeIds(ids)
      setPhotos((current) => [{ id: stored.id, src }, ...current])
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That photo could not be stored.'))
    } finally {
      setRatio(null)
    }
  }

  async function remove(id: string) {
    setError(null)
    try {
      await deleteImage(id)
      writeIds(readIds().filter((item) => item !== id))
      setPhotos((current) => {
        const match = current.find((photo) => photo.id === id)
        if (match) URL.revokeObjectURL(match.src)
        return current.filter((photo) => photo.id !== id)
      })
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That photo could not be removed.'))
    }
  }

  return (
    <Panel
      title="Inspiration"
      lede="These photos are private. Another person, including a technician, cannot open them."
    >
      <Notice>
        Photos uploaded on this phone come back after a refresh. A new device cannot see them yet, because the server does not return a list of inspiration photos.
      </Notice>
      <div className="mt-4">
        <Alert message={error} />
      </div>
      <label className="mt-4 flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]">
        Upload a photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            void onFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </label>
      <ProgressBar ratio={ratio} />
      {loading ? <p className="mt-4 text-[#6d5b55]">Loading photos…</p> : null}
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {photos.map((photo) => (
          <li key={photo.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
            <img src={photo.src} alt="" className="aspect-square w-full object-cover" />
            <div className="px-3 py-3">
              <button
                type="button"
                onClick={() => {
                  void remove(photo.id)
                }}
                className="min-h-11 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]"
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
