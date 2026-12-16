export type PersistedNailPreferences = {
  shapes: string[]
  lengths: string[]
  colors: string[]
  notes: string | null
}

export type RecommendationPreferenceDraft = PersistedNailPreferences & {
  budget: string | null
  occasion: string | null
  style: string | null
  finish: string | null
}

export function persistedNailPreferences(draft: RecommendationPreferenceDraft): PersistedNailPreferences {
  return {
    shapes: [...draft.shapes],
    lengths: [...draft.lengths],
    colors: [...draft.colors],
    notes: draft.notes,
  }
}
