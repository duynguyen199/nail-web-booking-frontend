export type PublicRole = 'CLIENT' | 'NAIL_TECH'

export type UserRole = PublicRole | 'ADMIN'

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DISABLED'

export type TechnicianStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export type PublicUser = {
  id: string
  username: string
  email: string
  phoneNumber: string
  role: UserRole
  avatarUrl: string | null
  accountStatus: AccountStatus
  technicianStatus: TechnicianStatus | null
  emailVerified: boolean
  mfaEnabled?: boolean
  createdAt: string
}

export type SessionResponse = {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: PublicUser
}

export type RegisterRequest = {
  username: string
  password: string
  email: string
  phoneNumber: string
  role: PublicRole
  avatarUrl?: string
}

export type UpdateMeRequest = {
  phoneNumber?: string
  avatarUrl?: string
}
