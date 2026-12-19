export type NailPreferences = {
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

export type FavoriteDesign = {
  id: string
  url: string
  techId: string
  createdAt: string
}

export type ClientProfile = {
  id: string | null
  userId: string
  fullName: string | null
  email: string
  phoneNumber: string
  avatarUrl: string | null
  emailVerified: boolean
  nailPreferences: NailPreferences
  favoriteDesigns: FavoriteDesign[]
}

export type PortfolioService = {
  id: string
  serviceId: string
  techId: string
  name: string
  description: string
  price: number
  durationMinutes: number
  isActive: boolean
}

export type DesignPhoto = {
  id: string
  thumbnailUrl: string | null
  url: string | null
}

export type PublicDesign = {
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
  publication?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  audience?: 'PUBLIC' | 'PRIVATE'
  category?: string | null
  service: PortfolioService | null
  photos: DesignPhoto[]
}

export type DesignPage = {
  data: PublicDesign[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export type ImagePage = {
  data: StoredImage[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export type PublicTechnician = {
  id: string
  userId: string
  username: string
  businessName: string | null
  description: string | null
  bio: string | null
  profilePictureUrl: string | null
  coverImageUrl: string | null
  yearOfExp: number
  specialties: string[]
  location: string | null
  ratingAvg: number
  portfolio: FavoriteDesign[]
}

export type TechnicianPage = {
  data: PublicTechnician[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export type StoredImage = {
  id: string
  purpose: string
  visibility: 'PUBLIC' | 'PRIVATE'
  contentType: string
  byteSize: number
  width: number
  height: number
  createdAt: string
  url: string | null
  thumbnailUrl: string | null
}

export type AppointmentVisit = {
  id: string
  clientId?: string
  techId: string
  serviceId: string
  portfolioImageId?: string | null
  startAt: string
  endAt: string
  status: string
  reason: string | null
  serviceName: string
  price: number
  durationMinutes: number
  currency?: string
  rescheduledFromId?: string | null
  tech?: { username?: string; email?: string }
  canCheckIn?: boolean
  checkInOpensAt?: string
  checkInClosesAt?: string
  checkInUnavailableReason?: string | null
  serverTime?: string
  technicianTimeZone?: string
  canCancel?: boolean
  cancelUnavailableReason?: string | null
  cancellationNoticeWaived?: boolean
  canReschedule?: boolean
  rescheduleUnavailableReason?: string | null
  rescheduleNoticeWaived?: boolean
  service?: {
    name?: string
    description?: string
    price?: number
    durationMinutes?: number
  }
}

export const MAX_IMAGE_BYTES = 5_000_000

export const SUGGESTED_SHAPES = ['almond', 'square', 'oval', 'coffin', 'stiletto']
export const SUGGESTED_LENGTHS = ['short', 'medium', 'long']
export const SUGGESTED_COLORS = ['nude', 'pink', 'red', 'black', 'white', 'gold']
