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
