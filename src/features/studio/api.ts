import axios from 'axios'
import { useQuery } from '@tanstack/react-query'
import type { PortfolioImage, StudioData, TechListResponse, TechProfile } from './types'
import { slugify } from './format'
import { sampleStudio } from './sample'

const configured = import.meta.env.VITE_API_BASE_URL?.trim()
const baseURL = (configured ? configured : 'http://localhost:3001').replace(/\/$/, '')

export const studioApi = axios.create({
  baseURL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

type ApiErrorBody = {
  message?: string | string[]
}

export function missingStudio(): Error {
  const error = new Error('This studio link is not available.')
  error.name = 'StudioNotFoundError'
  return error
}

export function isStudioNotFound(error: unknown): error is Error {
  return error instanceof Error && error.name === 'StudioNotFoundError'
}

export function errorMessage(error: unknown, fallback: string): string {
  if (isStudioNotFound(error)) return error.message
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as ApiErrorBody | undefined)?.message
    if (Array.isArray(message)) {
      const text = message.filter((item) => item.trim()).join(' ')
      if (text) return text
    } else if (typeof message === 'string' && message.trim()) {
      return message
    }
    if (!error.response) {
      return "We couldn't reach the studio. Try again in a moment."
    }
  }
  return fallback
}

function profileMatchesSlug(profile: TechProfile, slug: string): boolean {
  const raw = slug.trim()
  const wanted = slugify(raw)
  const username = profile.user?.username ?? ''
  if (wanted && (slugify(username) === wanted || username.toLowerCase() === raw.toLowerCase())) {
    return true
  }
  return profile.id === raw || profile.userId === raw || profile.user?.id === raw
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function findProfile(slug: string): Promise<TechProfile> {
  const { data } = await studioApi.get<TechListResponse>('/nail-tech-profile', {
    params: { page: 1, limit: 100 },
  })
  const profiles = Array.isArray(data?.data) ? data.data : []
  const match = profiles.find((profile) => profileMatchesSlug(profile, slug))
  if (match?.user?.id) return match

  if (UUID.test(slug.trim())) {
    try {
      const response = await studioApi.get<TechProfile>(
        `/nail-tech-profile/${encodeURIComponent(slug.trim())}`,
      )
      if (response.data?.user?.id) return response.data
    } catch (error) {
      if (!(axios.isAxiosError(error) && error.response?.status === 404)) throw error
    }
  }

  throw missingStudio()
}

async function loadPhotos(userId: string): Promise<PortfolioImage[]> {
  const { data } = await studioApi.get<PortfolioImage[]>(
    `/portfolio/${encodeURIComponent(userId)}/portfolio`,
  )
  return Array.isArray(data) ? data.filter((photo) => photo.id) : []
}

function usesSampleStudio(): boolean {
  return !import.meta.env.VITE_API_BASE_URL?.trim() && import.meta.env.PROD
}

export async function loadStudio(slug: string): Promise<StudioData> {
  if (usesSampleStudio()) {
    const sample = sampleStudio(slug)
    if (!sample) throw missingStudio()
    return sample
  }
  const profile = await findProfile(slug)
  const photos = await loadPhotos(profile.user.id)
  return { profile, photos }
}

export function useStudio(slug: string) {
  return useQuery({
    queryKey: ['studio', slug],
    queryFn: () => loadStudio(slug),
    enabled: slug.trim().length > 0,
    retry: (failureCount, error) => !isStudioNotFound(error) && failureCount < 1,
  })
}
