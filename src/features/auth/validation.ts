import type { PublicRole } from './types'

const passwordPattern = /((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/
const phonePattern = /^\+?[1-9]\d{1,14}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type FieldErrors<T extends string> = Partial<Record<T, string>>

export type RegisterFields = {
  username: string
  email: string
  phoneNumber: string
  password: string
  confirmPassword: string
  role: PublicRole | ''
}

export type SignInFields = {
  username: string
  password: string
}

export type EmailFields = {
  email: string
}

export type PasswordResetFields = {
  token: string
  password: string
  confirmPassword: string
}

export type TokenFields = {
  token: string
}

export type ProfileFields = {
  phoneNumber: string
  avatarUrl: string
}

export function validateRegister(input: RegisterFields): FieldErrors<keyof RegisterFields> {
  const errors: FieldErrors<keyof RegisterFields> = {}
  const username = input.username.trim()
  if (username.length < 4 || username.length > 20) {
    errors.username = 'Username must be 4 to 20 characters.'
  }
  if (!emailPattern.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  if (!phonePattern.test(input.phoneNumber.trim())) {
    errors.phoneNumber = 'Use a phone number with the country code, such as +12025550123.'
  }
  if (!isNewPassword(input.password)) {
    errors.password = 'Use 8 to 20 characters with upper and lower case, plus a number or symbol.'
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  if (input.role !== 'CLIENT' && input.role !== 'NAIL_TECH') {
    errors.role = 'Choose client or nail technician.'
  }
  return errors
}

export function validateSignIn(input: SignInFields): FieldErrors<keyof SignInFields> {
  const errors: FieldErrors<keyof SignInFields> = {}
  const username = input.username.trim()
  if (!username || username.length > 254) {
    errors.username = 'Enter your username or email.'
  }
  if (input.password.length < 8 || input.password.length > 72) {
    errors.password = 'Password must be 8 to 72 characters.'
  }
  return errors
}

export function validateEmail(input: EmailFields): FieldErrors<keyof EmailFields> {
  const errors: FieldErrors<keyof EmailFields> = {}
  if (!emailPattern.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  return errors
}

export function validateToken(input: TokenFields): FieldErrors<keyof TokenFields> {
  const errors: FieldErrors<keyof TokenFields> = {}
  if (input.token.trim().length < 20) {
    errors.token = 'Open the link from your email, or paste the full token.'
  }
  return errors
}

export function validatePasswordReset(
  input: PasswordResetFields,
): FieldErrors<keyof PasswordResetFields> {
  const errors: FieldErrors<keyof PasswordResetFields> = {
    ...validateToken({ token: input.token }),
  }
  if (!isNewPassword(input.password)) {
    errors.password = 'Use 8 to 20 characters with upper and lower case, plus a number or symbol.'
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  return errors
}

export function validateProfile(input: ProfileFields): FieldErrors<keyof ProfileFields> {
  const errors: FieldErrors<keyof ProfileFields> = {}
  if (!phonePattern.test(input.phoneNumber.trim())) {
    errors.phoneNumber = 'Use a phone number with the country code, such as +12025550123.'
  }
  const avatarUrl = input.avatarUrl.trim()
  if (avatarUrl && !isHttpUrl(avatarUrl)) {
    errors.avatarUrl = 'Photo address must start with http:// or https://.'
  }
  return errors
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}

function isNewPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 20 && passwordPattern.test(password)
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
