import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { addDesignPhoto, deletePhoto, linkDesign, listMyDesigns, listOfferings, orderDesignPhotos, replacePhoto, uploadDesign } from './api'
import { DesignEditor } from './DesignEditor'
import { movePhoto } from './photos'
import { isCoverPhoto } from '../client/gallery'
import { photoFileError } from './studio'
import { money, minutes } from '../client/format'
import { Alert, Notice, Panel, PrimaryButton, ProgressBar } from './ui'
import type { PortfolioDesign, TechnicianOffering } from './types'

export function LooksPage() {
  const { user } = useAuth()
  const confirm = useConfirm()
  const [designs, setDesigns] = useState<PortfolioDesign[]>([])
  const [offerings, setOfferings] = useState<TechnicianOffering[]>([])
  const [links, setLinks] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [uploadRatio, setUploadRatio] = useState<number | null>(null)
  const [uploadName, setUploadName] = useState<string | null>(null)
  const [previews, setPreviews] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([listMyDesigns(), listOfferings(user.id)])
      .then(([nextDesigns, nextOfferings]) => {
        if (!active) return
        setDesigns(nextDesigns)
        setOfferings(nextOfferings.filter((item) => item.isActive))
        setLinks(Object.fromEntries(nextDesigns.map((design) => [design.id, design.service?.id ?? ''])))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Your looks could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  async function refresh() {
    if (!user) return
    const next = await listMyDesigns()
    setDesigns(next)
    setLinks(Object.fromEntries(next.map((design) => [design.id, design.service?.id ?? ''])))
  }

  async function onUpload(files: FileList | null) {
    if (!files?.length || !user) return
    setError(null)
    setNotice(null)
    const list = [...files]
    for (const file of list) {
      const problem = photoFileError(file)
      if (problem) {
        setError(problem)
        return
      }
    }
    const urls = list.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    try {
      const [first, ...rest] = list
      if (!first) return
      setUploadName(first.name)
      setUploadRatio(0)
      const created = await uploadDesign(user.id, first, setUploadRatio)
      for (const file of rest) {
        setUploadName(file.name)
        setUploadRatio(0)
        await addDesignPhoto(created.id, file, setUploadRatio)
      }
      await refresh()
      setNotice(rest.length === 0 ? 'Look published.' : 'Look published with your photos.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The look could not be uploaded. You can try those files again.'))
    } finally {
      urls.forEach((url) => URL.revokeObjectURL(url))
      setPreviews([])
      setUploadRatio(null)
      setUploadName(null)
    }
  }

  async function onAdd(designId: string, file: File | undefined) {
    if (!file) return
    const problem = photoFileError(file)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(designId)
    setError(null)
    const preview = URL.createObjectURL(file)
    setPreviews([preview])
    setUploadName(file.name)
    setUploadRatio(0)
    try {
      await addDesignPhoto(designId, file, setUploadRatio)
      await refresh()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be added. You can try that file again.'))
    } finally {
      URL.revokeObjectURL(preview)
      setPreviews([])
      setBusy(null)
      setUploadRatio(null)
      setUploadName(null)
    }
  }

  async function onReplace(imageId: string, file: File | undefined) {
    if (!file) return
    const problem = photoFileError(file)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(imageId)
    setError(null)
    const preview = URL.createObjectURL(file)
    setPreviews([preview])
    setUploadName(file.name)
    setUploadRatio(0)
    try {
      await replacePhoto(imageId, file, setUploadRatio)
      await refresh()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be replaced. The previous photo is still in place.'))
    } finally {
      URL.revokeObjectURL(preview)
      setPreviews([])
      setBusy(null)
      setUploadRatio(null)
      setUploadName(null)
    }
  }

  async function onDelete(imageId: string) {
    const accepted = await confirm({
      title: 'Remove this photo?',
      body: 'Clients will no longer see this photo on the look.',
      confirmLabel: 'Remove photo',
    })
    if (!accepted) return
    setBusy(imageId)
    setError(null)
    try {
      await deletePhoto(imageId)
      await refresh()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be removed.'))
    } finally {
      setBusy(null)
    }
  }

  async function onOrder(designId: string, photoIds: string[], coverPhotoId: string) {
    setBusy(designId)
    setError(null)
    try {
      await orderDesignPhotos(designId, photoIds, coverPhotoId)
      await refresh()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photos could not be reordered.'))
    } finally {
      setBusy(null)
    }
  }

  async function onLink(designId: string, technicianServiceId: string | null) {
    setBusy(designId)
    setError(null)
    try {
      await linkDesign(designId, technicianServiceId)
      await refresh()
      setNotice(technicianServiceId ? 'Price linked.' : 'Price removed from this look.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The price could not be linked.'))
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return (
      <Panel title="Looks">
        <p className="text-[#6d5b55]">Loading your looks…</p>
      </Panel>
    )
  }

  return (
    <Panel title="Portfolio" lede="Publish a look with several photos, choose the cover clients see first, and attach your price.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]">
          New look
          <input
            id="portfolio-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={(event) => {
              void onUpload(event.target.files)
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
              void onUpload(event.target.files)
              event.target.value = ''
            }}
          />
        </label>
      </div>
      {uploadName ? <p className="mt-2 text-sm text-[#6d5b55]">{uploadName}</p> : null}
      <ProgressBar ratio={uploadRatio} />
      {previews.length > 0 ? (
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {previews.map((src) => (
            <li key={src}>
              <img src={src} alt="" className="aspect-square w-full rounded-2xl object-cover" />
            </li>
          ))}
        </ul>
      ) : null}
      {designs.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[#fffaf7] px-4 py-4 text-sm leading-5 text-[#6d5b55]">
          You have not published a look yet.
        </p>
      ) : null}
      <ul className="mt-4 space-y-4">
        {designs.map((design) => {
          const picture = design.photos.find((photo) => photo.thumbnailUrl || photo.url)
          const src = picture?.thumbnailUrl || picture?.url || null
          return (
            <li key={design.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
              {src ? (
                <img src={src} alt="" className="aspect-square w-full object-cover" />
              ) : (
                <div className="flex aspect-square items-center justify-center bg-[#f4e4e6] px-6 text-center text-sm text-[#6e2c3a]">
                  Photo unavailable
                </div>
              )}
              <div className="px-4 py-4">
                <p className="text-sm font-semibold">{design.name || (design.service ? design.service.name : 'Request a quote')}</p>
                <p className="text-xs text-[#6d5b55]">
                  {design.publication === 'DRAFT' ? 'Draft' : design.publication === 'ARCHIVED' ? 'Archived' : 'Published'}
                  {' · '}
                  {design.audience === 'PRIVATE' ? 'Private' : 'Public'}
                </p>
                {design.service ? (
                  <p className="text-sm text-[#6d5b55]">
                    {money(design.service.price)} · {minutes(design.service.durationMinutes)}
                  </p>
                ) : null}
                {offerings.length === 0 ? (
                  <p className="mt-2 text-sm text-[#6d5b55]">
                    <Link to="/technician/services" className="font-semibold text-[#6e2c3a] underline">
                      Save a price
                    </Link>{' '}
                    before linking this look.
                  </p>
                ) : (
                  <label className="mt-3 block text-sm font-semibold" htmlFor={`service-${design.id}`}>
                    Price
                    <select
                      id={`service-${design.id}`}
                      value={links[design.id] ?? ''}
                      onChange={(event) => setLinks((current) => ({ ...current, [design.id]: event.target.value }))}
                      className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-3"
                    >
                      <option value="">Choose a price</option>
                      {offerings.map((offering) => (
                        <option key={offering.id} value={offering.id}>
                          {offering.name} · {money(offering.price)} · {minutes(offering.durationMinutes)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="mt-3">
                  <PrimaryButton
                    pending={busy === design.id}
                    onClick={() => {
                      const selected = links[design.id]
                      if (!selected) {
                        setError('Choose a price to link.')
                        return
                      }
                      void onLink(design.id, selected)
                    }}
                  >
                    Link price
                  </PrimaryButton>
                </div>
                {design.service ? (
                  <button
                    type="button"
                    disabled={busy === design.id}
                    onClick={() => void onLink(design.id, null)}
                    className="mt-2 min-h-11 w-full rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                  >
                    Remove price
                  </button>
                ) : null}
                <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a]">
                  Add a photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      void onAdd(design.id, event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
                <p className="mt-3 text-sm text-[#6d5b55]">The cover is the photo clients see first. Remove it to use the next photo.</p>
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {design.photos.map((photo, index) => {
                    const src = photo.thumbnailUrl || photo.url
                    const cover = isCoverPhoto(design, photo)
                    return (
                      <li key={photo.id} className="overflow-hidden rounded-2xl bg-[#f3ebe4]">
                        {src ? <img src={src} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-[#f4e4e6]" />}
                        <div className="flex flex-col gap-1 px-2 py-2">
                          <span className="text-xs font-semibold text-[#6e2c3a]">{cover ? 'Cover' : `Photo ${index + 1}`}</span>
                          <button
                            type="button"
                            disabled={busy === design.id || index === 0}
                            onClick={() => {
                              const ids = movePhoto(design.photos.map((item) => item.id), photo.id, -1)
                              if (ids) void onOrder(design.id, ids, cover ? photo.id : design.photos.find((item) => isCoverPhoto(design, item))?.id || ids[0])
                            }}
                            className="min-h-11 rounded-full text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                          >
                            Move earlier
                          </button>
                          <button
                            type="button"
                            disabled={busy === design.id || index === design.photos.length - 1}
                            onClick={() => {
                              const ids = movePhoto(design.photos.map((item) => item.id), photo.id, 1)
                              const coverId = design.photos.find((item) => isCoverPhoto(design, item))?.id || ids?.[0]
                              if (ids && coverId) void onOrder(design.id, ids, coverId)
                            }}
                            className="min-h-11 rounded-full text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                          >
                            Move later
                          </button>
                          {cover ? null : (
                            <button
                              type="button"
                              disabled={busy === design.id}
                              onClick={() => void onOrder(design.id, design.photos.map((item) => item.id), photo.id)}
                              className="min-h-11 rounded-full text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                            >
                              Make cover
                            </button>
                          )}
                          <label className="min-h-11 cursor-pointer rounded-full py-2 text-center text-sm font-semibold text-[#6e2c3a]">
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
                            disabled={busy === photo.id}
                            onClick={() => void onDelete(photo.id)}
                            className="min-h-11 rounded-full text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <DesignEditor design={design} onChanged={refresh} />
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
