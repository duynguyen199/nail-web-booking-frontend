export type PersistedNailPreferences = {
  shapes: string[]
  lengths: string[]
  colors: string[]
  notes: string | null
  location: string | null
  budget: string | null
  occasion: string | null
  style: string | null
  finish: string | null
}

export function persistedNailPreferences(draft: PersistedNailPreferences): PersistedNailPreferences {
  return {
    shapes: [...draft.shapes],
    lengths: [...draft.lengths],
    colors: [...draft.colors],
    notes: draft.notes,
    location: blank(draft.location),
    budget: blank(draft.budget),
    occasion: blank(draft.occasion),
    style: blank(draft.style),
    finish: blank(draft.finish),
  }
}

function blank(value: string | null): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}
