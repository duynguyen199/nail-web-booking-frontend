import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { addDesignPhoto, deletePhoto, linkDesign, listDesigns, listOfferings, replacePhoto, uploadDesign } from './api'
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
    Promise.all([listDesigns(user.id), listOfferings(user.id)])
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
    const next = await listDesigns(user.id)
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
      for (const file of list) {
        setUploadName(file.name)
        setUploadRatio(0)
        await uploadDesign(user.id, file, setUploadRatio)
      }
      await refresh()
      setNotice(list.length === 1 ? 'Look uploaded.' : `${list.length} looks uploaded.`)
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
      body: 'If it is the last photo, the design row can remain because the API does not delete a design.',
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
    <Panel title="Looks" lede="Each upload becomes a design. You can add more photos, replace one, or attach a price you already saved.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <Notice>
        The API does not delete a design or give it a name. Removing the last photo leaves the design in place.
      </Notice>
      <label className="mt-4 flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-[#6e2c3a] px-4 text-base font-semibold text-[#f6f0ea]">
        Upload looks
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
      {designs.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No looks yet.</p> : null}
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
                  No photo. This design is still stored.
                </div>
              )}
              <div className="px-4 py-4">
                <p className="text-sm font-semibold">{design.service ? design.service.name : 'No price linked'}</p>
                {design.service ? (
                  <p className="text-sm text-[#6d5b55]">
                    {money(design.service.price)} · {minutes(design.service.durationMinutes)}
                  </p>
                ) : null}
                {offerings.length === 0 ? (
                  <p className="mt-2 text-sm text-[#6d5b55]">
                    <Link to="/technician/prices" className="font-semibold text-[#6e2c3a] underline">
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
                <ul className="mt-3 space-y-2">
                  {design.photos.map((photo, index) => (
                    <li key={photo.id} className="flex items-center justify-between gap-2 rounded-2xl bg-[#f3ebe4] px-3 py-2">
                      <span className="text-sm">Photo {index + 1}</span>
                      <span className="flex gap-2">
                        <label className="min-h-11 cursor-pointer rounded-full px-2 py-2 text-sm font-semibold text-[#6e2c3a]">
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
                          className="min-h-11 rounded-full px-2 text-sm font-semibold text-[#6e2c3a] disabled:opacity-60"
                        >
                          Remove
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
