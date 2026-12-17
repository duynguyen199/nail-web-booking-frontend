import { useEffect, useState } from 'react'
import { apiBaseUrl } from '../auth/config'

type DesignPhoto = {
  id: string
  url: string
  photos: Array<{ thumbnailUrl?: string | null; url?: string | null }>
}

export function ReferencePhoto({ designId, techId }: { designId: string | null | undefined; techId: string | null | undefined }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!designId || !techId) return
    let active = true
    fetch(`${apiBaseUrl}/portfolio/${encodeURIComponent(techId)}/portfolio`)
      .then(async (response) => {
        if (!response.ok) throw new Error('portfolio')
        return (await response.json()) as unknown
      })
      .then((body) => {
        if (!active || !Array.isArray(body)) return
        const design = body.find((item): item is DesignPhoto => {
          return Boolean(item) && typeof item === 'object' && (item as { id?: unknown }).id === designId
        })
        const photo = design?.photos.find((item) => item.thumbnailUrl || item.url)
        setSrc(photo?.thumbnailUrl || photo?.url || design?.url || null)
      })
      .catch(() => {
        if (active) setSrc(null)
      })
    return () => {
      active = false
    }
  }, [designId, techId])

  if (!designId) return null
  if (!src) {
    return <p className="mt-2 text-sm text-[#6d5b55]">Reference photos stay with this visit.</p>
  }
  return <img src={src} alt="Reference design" className="mt-2 h-24 w-24 rounded-2xl object-cover" />
}
