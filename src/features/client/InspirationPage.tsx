import { useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { useConfirm } from '../confirmContext'
import { deleteImage, imageThumbnail, replaceImage, uploadInspiration } from './api'
import { Alert, Panel, ProgressBar } from './ui'
import { MAX_IMAGE_BYTES } from './types'

type Preview = { id: string; src: string }

export function InspirationPage() {
  const confirm = useConfirm()
  const [photos, setPhotos] = useState<Preview[]>([])
  const [pendingSrc, setPendingSrc] = useState<string | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function onFiles(list: FileList | null) {
    if (!list) return
    for (const file of list) {
      await onFile(file)
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setNotice(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That photo is larger than 5 MB.')
      return
    }
    const preview = URL.createObjectURL(file)
    setPendingSrc(preview)
    setRatio(0)
    try {
      const stored = await uploadInspiration(file, setRatio)
      const blob = await imageThumbnail(stored.id)
      const src = URL.createObjectURL(blob)
      setPhotos((current) => [{ id: stored.id, src }, ...current.filter((photo) => photo.id !== stored.id)])
      setNotice('Photo saved. Only you can see it.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That photo could not be stored. You can try the same file again.'))
    } finally {
      URL.revokeObjectURL(preview)
      setPendingSrc(null)
      setRatio(null)
    }
  }

  async function onReplace(id: string, file: File | undefined) {
    if (!file) return
    setError(null)
    setNotice(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That photo is larger than 5 MB.')
      return
    }
    const preview = URL.createObjectURL(file)
    setPendingSrc(preview)
    setRatio(0)
    try {
      await replaceImage(id, file, setRatio)
      const blob = await imageThumbnail(id)
      const src = URL.createObjectURL(blob)
      setPhotos((current) => {
        const previous = current.find((photo) => photo.id === id)
        if (previous) URL.revokeObjectURL(previous.src)
        return current.map((photo) => (photo.id === id ? { id, src } : photo))
      })
      setNotice('Photo replaced.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That photo could not be replaced. The previous one is still saved.'))
    } finally {
      URL.revokeObjectURL(preview)
      setPendingSrc(null)
      setRatio(null)
    }
  }

  async function remove(id: string) {
    const accepted = await confirm({
      title: 'Remove this inspiration photo?',
      body: 'It is deleted from your private photos.',
      confirmLabel: 'Remove photo',
    })
    if (!accepted) return
    setError(null)
    setNotice(null)
    try {
      await deleteImage(id)
      setPhotos((current) => {
        const match = current.find((photo) => photo.id === id)
        if (match) URL.revokeObjectURL(match.src)
        return current.filter((photo) => photo.id !== id)
      })
      setNotice('Photo removed.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'That photo could not be removed.'))
    }
  }

  return (
    <Panel
      title="Inspiration"
      lede="These photos stay private. They are not part of a public studio."
    >
      <div className="mt-4">
        <Alert message={error} />
      </div>
      {notice ? <p className="mt-3 rounded-2xl bg-[#fffaf7] px-4 py-3 text-sm text-[#6e2c3a]">{notice}</p> : null}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]">
          Choose photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={(event) => {
              void onFiles(event.target.files)
              event.target.value = ''
            }}
          />
        </label>
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] px-4 text-base font-semibold text-[#6e2c3a]">
          Take a photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              void onFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
      </div>
      <ProgressBar ratio={ratio} />
      {pendingSrc ? <img src={pendingSrc} alt="" className="mt-4 aspect-square w-full max-w-48 rounded-3xl object-cover" /> : null}
      {photos.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">You have not saved an inspiration photo yet.</p>
      ) : null}
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {photos.map((photo) => (
          <li key={photo.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
            <img src={photo.src} alt="" className="aspect-square w-full object-cover" />
            <div className="flex flex-col gap-2 px-3 py-3">
              <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
                Replace
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    void onReplace(photo.id, event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
              </label>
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
