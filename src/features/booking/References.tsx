import { useEffect, useRef, useState } from 'react'
import { authorizedBlob, authorizedJson } from '../auth/api'

function Photo({ id }: { id: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [src, setSrc] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    let url = ''
    authorizedBlob('/images/' + encodeURIComponent(id) + '/content')
      .then((blob) => {
        if (active) {
          url = URL.createObjectURL(blob)
          setSrc(url)
        }
      })
      .catch(() => {
        if (active) setSrc('error')
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, attempt])
  if (!src) return <span role="status">Loading photo…</span>
  if (src === 'error')
    return (
      <button
        onClick={() => {
          setSrc('')
          retry((n) => n + 1)
        }}
      >
        Retry photo
      </button>
    )
  return (
    <>
      <button aria-label="Preview reference photo" onClick={() => dialog.current?.showModal()}>
        <img
          className="aspect-square w-full rounded-xl object-cover"
          src={src}
          onError={() => setSrc('error')}
          alt="Visit reference"
        />
      </button>
      <dialog ref={dialog} className="m-auto rounded-2xl bg-white p-3 backdrop:bg-black/60">
        <button className="min-h-11 w-full" onClick={() => dialog.current?.close()}>
          Close preview
        </button>
        <img className="max-h-[75dvh] max-w-[85vw]" src={src} alt="Visit reference" />
      </dialog>
    </>
  )
}

export function References({ visit }: { visit: string }) {
  const [ids, setIds] = useState<string[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    authorizedJson<{ id: string; appointmentId: string }[]>(
      'GET',
      '/images/appointments/' + encodeURIComponent(visit),
    )
      .then((rows) => {
        if (active) setIds(rows.filter((r) => r.appointmentId === visit).map((r) => r.id))
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [visit, attempt])
  return (
    <section className="mt-4 border-t border-[#e4d3cc] pt-3 text-sm">
      <h3 className="font-bold">Reference photos</h3>
      {error ? (
        <button
          className="min-h-11"
          onClick={() => {
            setError(false)
            retry((n) => n + 1)
          }}
        >
          Photos unavailable · Retry
        </button>
      ) : ids === null ? (
        <p role="status">Loading photos…</p>
      ) : ids.length ? (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {ids.map((id) => (
            <Photo key={id} id={id} />
          ))}
        </div>
      ) : (
        <p>No photos attached.</p>
      )}
    </section>
  )
}
