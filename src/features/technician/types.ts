export type TechnicianStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | string

export type SocialLinks = {
  instagram: string | null
  facebook: string | null
  tiktok: string | null
  website: string | null
}

export type DesignSummary = {
  id: string
  url: string
  techId: string
  createdAt: string
}

export type TechnicianProfile = {
  id: string
  userId: string
  username: string
  email: string
  phoneNumber: string
  avatarUrl: string | null
  technicianStatus: TechnicianStatus | null
  businessName: string | null
  description: string | null
  bio: string | null
  profilePictureUrl: string | null
  coverImageUrl: string | null
  yearOfExp: number
  specialties: string[]
  location: string | null
  timeZone: string | null
  socialLinks: SocialLinks
  bufferMinutes: number
  workingHours: unknown
  ratingAvg: number
  portfolio: DesignSummary[]
}

export type DesignPhoto = {
  id: string
  url: string | null
  thumbnailUrl: string | null
}

export type LinkedService = {
  id: string
  serviceId: string
  techId: string
  name: string
  description: string
  price: number
  durationMinutes: number
  isActive: boolean
}

export type DesignPublication = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type DesignAudience = 'PUBLIC' | 'PRIVATE'

export type PortfolioDesign = {
  id: string
  techId: string
  key: string
  url: string
  createdAt: string
  name?: string | null
  description?: string | null
  shape?: string | null
  length?: string | null
  colors?: string[]
  technique?: string | null
  finish?: string | null
  style?: string | null
  occasion?: string | null
  publication?: DesignPublication
  audience?: DesignAudience
  category?: string | null
  service: LinkedService | null
  photos: DesignPhoto[]
}

export type DesignDetailsInput = {
  name?: string
  description?: string
  shape?: string
  length?: string
  colors?: string[]
  technique?: string
  finish?: string
  style?: string
  occasion?: string
  publication?: DesignPublication
  audience?: DesignAudience
}

export type CatalogService = {
  id: string
  name: string
  description: string
  price: number
  durationMinutes: number
  isActive: boolean
}

export type ServicePage = {
  data: CatalogService[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export type TechnicianOffering = {
  id: string
  techId: string
  serviceId: string
  name: string
  description: string
  price: number
  durationMinutes: number
  isActive: boolean
}

export type StoredImage = {
  id: string
  url: string | null
  thumbnailUrl: string | null
  portfolioImageId: string | null
}

export const MAX_IMAGE_BYTES = 5_000_000

export const SUGGESTED_SPECIALTIES = ['gel', 'acrylic', 'nail art', 'bridal']

export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const

export type Weekday = (typeof WEEKDAYS)[number]
