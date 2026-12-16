import { authorizedBlob, authorizedJson, uploadWithProgress } from '../auth/api'
import type {
  AppointmentVisit,
  ClientProfile,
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
