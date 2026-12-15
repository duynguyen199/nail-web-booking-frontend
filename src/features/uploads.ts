const imageIdPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi

export function imageIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const matches = url.match(imageIdPattern)
  return matches?.at(-1) ?? null
}
