export function movePhoto(ids: string[], id: string, direction: -1 | 1): string[] | null {
  const index = ids.indexOf(id)
  const next = index + direction
  if (index < 0 || next < 0 || next >= ids.length) return null
  const copy = [...ids]
  const [item] = copy.splice(index, 1)
  if (!item) return null
  copy.splice(next, 0, item)
  return copy
}
