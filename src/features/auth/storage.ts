const refreshKey = 'nail-booking.refreshToken'

export function readRefreshToken(): string | null {
  try {
    const value = localStorage.getItem(refreshKey)
    return value && value.trim() ? value : null
  } catch {
    return null
  }
}

export function writeRefreshToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(refreshKey, token)
    else localStorage.removeItem(refreshKey)
  } catch {
    // Private browsing can block storage. The session still works until reload.
  }
}
