import { authorizedJson } from '../auth/api'
import { listTechnicians } from './api'

export type StudioFacts = {
  timeZone: string
  businessName: string | null
}

export async function findStudio(techUserId: string): Promise<StudioFacts> {
  for (let page = 1; page <= 8; page += 1) {
    const result = await listTechnicians(page)
    const match = result.data.find((item) => item.userId === techUserId)
    if (match && match.id !== match.userId) {
      const profile = await authorizedProfile(match.id)
      return { timeZone: profile.timeZone || 'UTC', businessName: profile.businessName || match.businessName }
    }
    if (match) return { timeZone: 'UTC', businessName: match.businessName }
    if (page >= result.totalPages) break
  }
  return { timeZone: 'UTC', businessName: null }
}

function authorizedProfile(id: string): Promise<{ timeZone: string | null; businessName: string | null }> {
  return authorizedJson<{ timeZone: string | null; businessName: string | null }>('GET', `/nail-tech-profile/${encodeURIComponent(id)}`)
}
