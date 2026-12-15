import type { PublicUser } from '../auth/types'

export type Page<T> = {
  data: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type AdminUser = PublicUser

export type ServiceCategory = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  serviceCount: number
  createdAt: string
}

export type CatalogService = {
  id: string
  name: string
  description: string
  isActive: boolean
  categoryId: string | null
}

export type ServicePage = Page<CatalogService>

export type DesignReport = {
  id: string
  portfolioImageId: string
  designUrl: string
  designKey: string
  techId: string
  reporterId: string
  reporterUsername: string
  reason: string
  status: 'OPEN' | 'DISMISSED' | 'REMOVED'
  designAvailable?: boolean
  createdAt: string
  resolvedAt: string | null
}

export type AuditEntry = {
  id: string
  actorId: string
  actorUsername?: string
  actorName?: string
  action: string
  targetType: string
  targetId: string | null
  targetUsername?: string | null
  targetName?: string | null
  metadata: Record<string, string | null> | null
  createdAt: string
}

export type UserQuery = {
  q?: string
  role?: string
  accountStatus?: string
  technicianStatus?: string
  page?: number
  limit?: number
}
