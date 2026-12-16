const recoveryPattern = /^[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/

export function isAuthenticatorOrRecoveryCode(value: string): boolean {
  const code = value.trim()
  return /^\d{6}$/.test(code) || recoveryPattern.test(code)
}

export function readRecoveryCodes(value: unknown): string[] {
  if (!value || typeof value !== 'object') throw new Error('Recovery codes were not returned.')
  const codes = (value as { recoveryCodes?: unknown }).recoveryCodes
  if (!Array.isArray(codes) || codes.some((code) => typeof code !== 'string' || !recoveryPattern.test(code))) {
    throw new Error('Recovery codes were not returned.')
  }
  return [...codes]
}
