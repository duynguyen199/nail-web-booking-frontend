import { authorizedBlob, authorizedJson, uploadWithProgress } from '../auth/api'
import type {
  AppointmentVisit,
  ClientProfile,
  DesignPage,
  ImagePage,
  NailPreferences,
  PublicDesign,
  StoredImage,
  TechnicianPage,
} from './types'

export function getClientProfile(): Promise<ClientProfile> {
  return authorizedJson<ClientProfile>('GET', '/profiles/me/client')
}

export function saveClientProfile(input: {
  fullName?: string
  email?: string
  phoneNumber?: string
  nailPreferences?: NailPreferences
}): Promise<ClientProfile> {
  return authorizedJson<ClientProfile>('PATCH', '/profiles/me/client', input)
}

export function addFavorite(designId: string): Promise<ClientProfile> {
  return authorizedJson<ClientProfile>('POST', '/profiles/me/client/favorites', { designId })
}

export function removeFavorite(designId: string): Promise<ClientProfile> {
  return authorizedJson<ClientProfile>('DELETE', `/profiles/me/client/favorites/${encodeURIComponent(designId)}`)
}

export function listTechnicians(page: number): Promise<TechnicianPage> {
  return authorizedJson<TechnicianPage>('GET', `/nail-tech-profile?page=${page}&limit=12`)
}

export function listDesigns(techUserId: string): Promise<PublicDesign[]> {
  return authorizedJson<PublicDesign[]>('GET', `/portfolio/${encodeURIComponent(techUserId)}/portfolio`)
}

export type ExploreQuery = {
  color?: string
  shape?: string
  length?: string
  category?: string
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc'
  page?: number
  limit?: number
}

export function exploreDesigns(query: ExploreQuery): Promise<DesignPage> {
  const params = new URLSearchParams()
  if (query.color) params.set('color', query.color)
  if (query.shape) params.set('shape', query.shape)
  if (query.length) params.set('length', query.length)
  if (query.category) params.set('category', query.category)
  if (query.sort) params.set('sort', query.sort)
  params.set('page', String(query.page ?? 1))
  params.set('limit', String(query.limit ?? 12))
  return authorizedJson<DesignPage>('GET', `/designs?${params.toString()}`)
}

export function listInspiration(page: number): Promise<ImagePage> {
  return authorizedJson<ImagePage>('GET', `/images/inspiration?page=${page}&limit=12`)
}

export function shareInspiration(imageId: string, technicianId: string): Promise<{ technicianId: string }> {
  return authorizedJson<{ technicianId: string }>('POST', `/images/${encodeURIComponent(imageId)}/shares`, { technicianId })
}

export function revokeInspiration(imageId: string, technicianId: string): Promise<void> {
  return authorizedJson<void>('DELETE', `/images/${encodeURIComponent(imageId)}/shares/${encodeURIComponent(technicianId)}`)
}

export function listAppointments(): Promise<AppointmentVisit[]> {
  return authorizedJson<AppointmentVisit[]>('GET', '/appointment')
}

export function uploadAvatar(file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress('/images/avatar', file, onProgress) as Promise<StoredImage>
}

export function uploadInspiration(file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress('/images/inspiration', file, onProgress) as Promise<StoredImage>
}

export function replaceImage(id: string, file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress(`/images/${encodeURIComponent(id)}`, file, onProgress) as Promise<StoredImage>
}

export function imageMetadata(id: string): Promise<StoredImage> {
  return authorizedJson<StoredImage>('GET', `/images/${encodeURIComponent(id)}`)
}

export function imageThumbnail(id: string): Promise<Blob> {
  return authorizedBlob(`/images/${encodeURIComponent(id)}/thumbnail`)
}

export function deleteImage(id: string): Promise<{ id: string }> {
  return authorizedJson<{ id: string }>('DELETE', `/images/${encodeURIComponent(id)}`)
}
