import type { PortfolioImage } from './types'

export type PricedDesign = {
  serviceName: string
  description?: string
  price: number
  durationMinutes: number
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  return null
}

export function pricedDesign(photo: PortfolioImage): PricedDesign | null {
  const service = photo.service
  if (!service || service.isActive === false) return null
  const serviceName = typeof service.name === 'string' ? service.name.trim() : ''
  const price = finiteNumber(service.price)
  const durationMinutes = finiteNumber(service.durationMinutes)
  if (!serviceName || price === null || price < 0 || durationMinutes === null || durationMinutes <= 0) {
    return null
  }
  const description = typeof service.description === 'string' ? service.description.trim() : ''
  return {
    serviceName,
    description: description || undefined,
    price,
    durationMinutes,
  }
}

export function formatPrice(price: number): string {
  if (!Number.isFinite(price)) return ''
  const hasCents = Math.round(price * 100) % 100 !== 0
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(price)
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return ''
  const rounded = Math.round(minutes)
  return `${rounded} min`
}

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
