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

export type LinkedService = {
  id?: string
  serviceId?: string
  techId?: string
  name?: string | null
  description?: string | null
  price?: number | null
  durationMinutes?: number | null
  isActive?: boolean
}

export type PortfolioImage = {
  id: string
  techId: string
  key?: string
  url: string
  createdAt?: string
  service?: LinkedService | null
}

export type StudioData = {
  profile: TechProfile
  photos: PortfolioImage[]
  sample?: boolean
}
