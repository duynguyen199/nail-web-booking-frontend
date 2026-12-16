import type { PublicDesign, PublicTechnician } from './types'

export type PriceBand = '' | 'under-50' | '50-100' | 'over-100' | 'quote'

export type GalleryFilters = {
  query: string
  location: string
  price: PriceBand
  style: string
  duration: '' | 'under-45' | '45-90' | 'over-90'
  color?: string
  shape?: string
  length?: string
  category?: string
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc'
}

export type GalleryItem = {
  design: PublicDesign
  technician: PublicTechnician
}

export function designVisible(item: GalleryItem, filters: GalleryFilters): boolean {
  const { design, technician } = item
  if (filters.location && (technician.location ?? '') !== filters.location) return false
  if (filters.style && !technician.specialties.some((item) => item.toLowerCase() === filters.style.toLowerCase())) {
    return false
  }
  const price = design.service && Number.isFinite(design.service.price) ? design.service.price : null
  if (filters.price === 'quote' && price !== null) return false
  if (filters.price === 'under-50' && (price === null || price >= 50)) return false
  if (filters.price === '50-100' && (price === null || price < 50 || price > 100)) return false
  if (filters.price === 'over-100' && (price === null || price <= 100)) return false
  const duration = design.service && Number.isFinite(design.service.durationMinutes) ? design.service.durationMinutes : null
  if (filters.duration === 'under-45' && (duration === null || duration >= 45)) return false
  if (filters.duration === '45-90' && (duration === null || duration < 45 || duration > 90)) return false
  if (filters.duration === 'over-90' && (duration === null || duration <= 90)) return false
  const query = filters.query.trim().toLowerCase()
  if (!query) return true
  const haystack = [
    technician.businessName,
    technician.username,
    technician.location,
    technician.description,
    technician.bio,
    ...technician.specialties,
    design.service?.name,
    design.service?.description,
    design.name,
    design.description,
    design.shape,
    design.length,
    design.category,
    ...(design.colors ?? []),
  ]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

export function isCoverPhoto(design: { url: string; key: string }, photo: { url: string | null }): boolean {
  if (!photo.url) return false
  if (photo.url === design.url) return true
  return design.key.length > 0 && photo.url.endsWith(design.key)
}
