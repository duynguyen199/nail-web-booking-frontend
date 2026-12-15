export type TechUser = {
  id: string
  username: string
  email?: string
  phoneNumber?: string
  role?: string
  avatarUrl?: string | null
}

export type TechProfile = {
  id: string
  userId: string
  bio?: string | null
  yearOfExp?: number
  user: TechUser
}

export type TechListResponse = {
  data: TechProfile[]
  total?: number
  page?: number
  limit?: number
  totalPages?: number
}

export type PortfolioImage = {
  id: string
  techId: string
  key?: string
  url: string
  createdAt?: string
}

export type NailService = {
  id: string
  name: string
  description?: string
  durationMinutes: number
  price: number
  isActive?: boolean
}

export type ServiceListResponse = {
  data: NailService[]
  total?: number
  page?: number
  limit?: number
  totalPages?: number
}

export type StudioData = {
  profile: TechProfile
  photos: PortfolioImage[]
  services: NailService[]
}
