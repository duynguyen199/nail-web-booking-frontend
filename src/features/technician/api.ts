import { authorizedJson, uploadWithProgress } from '../auth/api'
import type {
  CatalogService,
  DesignDetailsInput,
  PortfolioDesign,
  ServicePage,
  StoredImage,
  TechnicianOffering,
  TechnicianProfile,
} from './types'
import type { ImagePage } from '../client/types'

export type StudioInput = {
  businessName: string | null
  description: string | null
  bio: string | null
  yearOfExp: number
  specialties: string[]
  location: string | null
  timeZone: string | null
  socialLinks: {
    instagram: string | null
    facebook: string | null
    tiktok: string | null
    website: string | null
  }
  bufferMinutes: number
  workingHours: Record<string, string[]>
}

export function getMyTechnician(): Promise<TechnicianProfile> {
  return authorizedJson<TechnicianProfile>('GET', '/profiles/me/technician')
}

export function createTechnician(userId: string, input: StudioInput): Promise<TechnicianProfile> {
  return authorizedJson<TechnicianProfile>('POST', '/nail-tech-profile/create', {
    userId,
    ratingAvg: 0,
    ...input,
  })
}

export function saveTechnician(input: StudioInput): Promise<TechnicianProfile> {
  return authorizedJson<TechnicianProfile>('PATCH', '/profiles/me/technician', input)
}

export function listDesigns(techUserId: string): Promise<PortfolioDesign[]> {
  return authorizedJson<PortfolioDesign[]>('GET', `/portfolio/${encodeURIComponent(techUserId)}/portfolio`)
}

export function listMyDesigns(): Promise<PortfolioDesign[]> {
  return authorizedJson<PortfolioDesign[]>('GET', '/designs/mine')
}

export function saveDesignDetails(designId: string, input: DesignDetailsInput): Promise<PortfolioDesign> {
  return authorizedJson<PortfolioDesign>('PATCH', `/designs/${encodeURIComponent(designId)}`, input)
}

export function publishDesign(designId: string): Promise<PortfolioDesign> {
  return authorizedJson<PortfolioDesign>('POST', `/designs/${encodeURIComponent(designId)}/publish`)
}

export function archiveDesign(designId: string): Promise<PortfolioDesign> {
  return authorizedJson<PortfolioDesign>('POST', `/designs/${encodeURIComponent(designId)}/archive`)
}

export function deleteDesign(designId: string): Promise<{ id: string }> {
  return authorizedJson<{ id: string }>('DELETE', `/designs/${encodeURIComponent(designId)}`)
}

export function orderDesignPhotos(designId: string, photoIds: string[], coverPhotoId: string): Promise<PortfolioDesign> {
  return authorizedJson<PortfolioDesign>('PATCH', `/designs/${encodeURIComponent(designId)}/photos`, {
    photoIds,
    coverPhotoId,
  })
}

export function listSharedInspiration(page: number): Promise<ImagePage> {
  return authorizedJson<ImagePage>('GET', `/images/inspiration/shared?page=${page}&limit=12`)
}

export function uploadDesign(
  techUserId: string,
  file: File,
  onProgress: (ratio: number) => void,
): Promise<PortfolioDesign> {
  return uploadWithProgress(`/portfolio/${encodeURIComponent(techUserId)}/portfolio`, file, onProgress) as Promise<PortfolioDesign>
}

export function addDesignPhoto(
  designId: string,
  file: File,
  onProgress: (ratio: number) => void,
): Promise<StoredImage> {
  return uploadWithProgress(`/images/portfolio/${encodeURIComponent(designId)}`, file, onProgress) as Promise<StoredImage>
}

export function replacePhoto(imageId: string, file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress(`/images/${encodeURIComponent(imageId)}`, file, onProgress) as Promise<StoredImage>
}

export function deletePhoto(imageId: string): Promise<{ id: string }> {
  return authorizedJson<{ id: string }>('DELETE', `/images/${encodeURIComponent(imageId)}`)
}

export function linkDesign(designId: string, technicianServiceId: string | null): Promise<PortfolioDesign> {
  return authorizedJson<PortfolioDesign>('PATCH', `/portfolio/designs/${encodeURIComponent(designId)}/service`, {
    technicianServiceId,
  })
}

export function uploadAvatar(file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress('/images/avatar', file, onProgress) as Promise<StoredImage>
}

export function uploadCover(file: File, onProgress: (ratio: number) => void): Promise<StoredImage> {
  return uploadWithProgress('/images/cover', file, onProgress) as Promise<StoredImage>
}

export async function listCatalog(): Promise<CatalogService[]> {
  const first = await authorizedJson<ServicePage>('GET', '/services?page=1&limit=50')
  const rows = [...first.data]
  const pages = Number.isFinite(first.totalPages) ? first.totalPages : 1
  for (let page = 2; page <= pages; page += 1) {
    const next = await authorizedJson<ServicePage>('GET', `/services?page=${page}&limit=50`)
    rows.push(...next.data)
  }
  return rows
}

export function listOfferings(techUserId: string): Promise<TechnicianOffering[]> {
  return authorizedJson<TechnicianOffering[]>('GET', `/services/technician?techId=${encodeURIComponent(techUserId)}`)
}

export function createOffering(input: {
  serviceId: string
  price: number
  durationMinutes: number
}): Promise<TechnicianOffering> {
  return authorizedJson<TechnicianOffering>('POST', '/services/technician', input)
}

export function updateOffering(
  id: string,
  input: { price?: number; durationMinutes?: number; isActive?: boolean },
): Promise<TechnicianOffering> {
  return authorizedJson<TechnicianOffering>('PATCH', `/services/technician/${encodeURIComponent(id)}`, input)
}

export function removeOffering(id: string): Promise<void> {
  return authorizedJson<void>('DELETE', `/services/technician/${encodeURIComponent(id)}`)
}
