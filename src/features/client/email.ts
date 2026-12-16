const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmailAddress(value: string): boolean {
  return emailPattern.test(value.trim())
}

export function emailChangeNeedsVerification(previous: string, next: string, emailVerified: boolean): boolean {
  return !emailVerified && previous.trim().toLowerCase() !== next.trim().toLowerCase()
}
