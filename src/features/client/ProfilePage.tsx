import { useEffect, useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/api'
import { emailChangeNeedsVerification, isEmailAddress } from './email'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { imageIdFromUrl } from '../uploads'
import { deleteImage, getClientProfile, saveClientProfile, uploadAvatar } from './api'
import { AuthenticatorPanel } from '../auth/AuthenticatorPanel'
import { NailPreferenceFields } from '../preferences/NailPreferenceFields'
import { persistedNailPreferences } from '../preferences/model'
import { Alert, Notice, Panel, PrimaryButton, ProgressBar } from './ui'
import { MAX_IMAGE_BYTES, SUGGESTED_COLORS, SUGGESTED_LENGTHS, SUGGESTED_SHAPES, type NailPreferences } from './types'

const phonePattern = /^\+?[1-9]\d{1,14}$/

const emptyPreferences: NailPreferences = {
  shapes: [],
  lengths: [],
  colors: [],
  notes: null,
  location: null,
  budget: null,
  occasion: null,
  style: null,
  finish: null,
}

export function ProfilePage() {
  const { logoutAll, resendVerification } = useAuth()
  const confirm = useConfirm()
  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [email, setEmail] = useState('')
  const [savedEmail, setSavedEmail] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [preferences, setPreferences] = useState<NailPreferences>(emptyPreferences)
  const [custom, setCustom] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [uploadRatio, setUploadRatio] = useState<number | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getClientProfile()
      .then((profile) => {
        if (!active) return
        setFullName(profile.fullName ?? '')
        setPhoneNumber(profile.phoneNumber)
        setEmail(profile.email)
        setSavedEmail(profile.email)
        setAvatarUrl(profile.avatarUrl)
        setPreferences({ ...emptyPreferences, ...profile.nailPreferences })
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Your profile could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function toggle(group: 'shapes' | 'lengths' | 'colors', value: string) {
    setPreferences((current) => {
      const list = current[group]
      const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
      if (next.length > 12) return current
      return { ...current, [group]: next }
    })
  }

  function addCustom() {
    const value = custom.trim().toLowerCase()
    if (!value) return
    if (value.length > 40) {
      setFieldError('Each preference must be 40 characters or fewer.')
      return
    }
    if (preferences.colors.includes(value) || preferences.colors.length >= 12) {
      setFieldError(preferences.colors.length >= 12 ? 'You can save up to 12 colors.' : null)
      return
    }
    setPreferences((current) => ({ ...current, colors: [...current.colors, value] }))
    setCustom('')
    setFieldError(null)
  }

  async function onAvatar(file: File | undefined) {
    if (!file) return
    setError(null)
    setNotice(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use a JPEG, PNG, or WebP photo.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('That photo is larger than 5 MB.')
      return
    }
    const preview = URL.createObjectURL(file)
    setLocalPreview(preview)
    setUploadRatio(0)
    try {
      await uploadAvatar(file, setUploadRatio)
      const profile = await getClientProfile()
      setAvatarUrl(profile.avatarUrl)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be uploaded. The previous photo is still in place.'))
    } finally {
      URL.revokeObjectURL(preview)
      setLocalPreview(null)
      setUploadRatio(null)
    }
  }

  async function onRemoveAvatar() {
    const id = imageIdFromUrl(avatarUrl)
    if (!id) {
      setError('Upload a new photo to replace this one.')
      return
    }
    const accepted = await confirm({
      title: 'Remove your profile photo?',
      body: 'Your account stays. You can upload another photo afterward.',
      confirmLabel: 'Remove photo',
    })
    if (!accepted) return
    setError(null)
    try {
      await deleteImage(id)
      setAvatarUrl(null)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be removed.'))
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    setError(null)
    const name = fullName.trim()
    if (!name || name.length > 80) {
      setFieldError('Enter a name up to 80 characters.')
      return
    }
    if (!phonePattern.test(phoneNumber.trim())) {
      setFieldError('Use a phone number with the country code, such as +12025550123.')
      return
    }
    const nextEmail = email.trim()
    if (!isEmailAddress(nextEmail)) {
      setFieldError('Enter a valid email address.')
      return
    }
    const notes = preferences.notes?.trim() ?? ''
    if (notes.length > 300) {
      setFieldError('Notes must be 300 characters or fewer.')
      return
    }
    setFieldError(null)
    setPending(true)
    try {
      const profile = await saveClientProfile({
        fullName: name,
        email: nextEmail,
        phoneNumber: phoneNumber.trim(),
        nailPreferences: persistedNailPreferences({
          shapes: preferences.shapes,
          lengths: preferences.lengths,
          colors: preferences.colors,
          notes: notes || null,
          location: preferences.location,
          budget: preferences.budget,
          occasion: preferences.occasion,
          style: preferences.style,
          finish: preferences.finish,
        }),
      })
      setPreferences({ ...emptyPreferences, ...profile.nailPreferences })
      setFullName(profile.fullName ?? '')
      setPhoneNumber(profile.phoneNumber)
      setEmail(profile.email)
      const changed = emailChangeNeedsVerification(savedEmail, profile.email, profile.emailVerified)
      setSavedEmail(profile.email)
      if (changed) {
        try {
          await resendVerification(profile.email)
          setNotice('Your email was updated. Check the new inbox and verify it before you sign in again.')
        } catch {
          setNotice('Your email was updated. Verify it from the sign-in page before you sign in again.')
        }
      } else {
        setNotice('Saved.')
      }
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Your profile could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return (
      <Panel title="Profile">
        <p className="text-[#6d5b55]">Loading your profile…</p>
      </Panel>
    )
  }

  return (
    <Panel title="Profile" lede="Your name, phone, photo, and nail preferences are stored on your account.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice tone="plain">{notice}</Notice>
        </div>
      ) : null}
      <div className="flex items-center gap-4">
        {localPreview || avatarUrl ? (
          <img src={localPreview || avatarUrl || ''} alt="" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#f4e4e6] text-sm text-[#6e2c3a]">
            Photo
          </div>
        )}
        <label className="min-h-12 cursor-pointer rounded-full border border-[#c48b93] px-4 py-3 text-sm font-semibold text-[#6e2c3a]">
          Upload photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              void onAvatar(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
        {avatarUrl ? (
          <button type="button" onClick={() => void onRemoveAvatar()} className="min-h-11 text-sm font-semibold text-[#6e2c3a]">
            Remove photo
          </button>
        ) : null}
      </div>
      <ProgressBar ratio={uploadRatio} />
      <p className="mt-2 text-sm text-[#6d5b55]">JPEG, PNG, or WebP up to 5 MB.</p>
      <form onSubmit={onSubmit} className="mt-4" noValidate>
        <Alert message={fieldError} />
        <label className="mt-4 block text-sm font-semibold" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="fullName">
          Name
        </label>
        <input
          id="fullName"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
        <label className="mt-4 block text-sm font-semibold" htmlFor="phoneNumber">
          Phone
        </label>
        <input
          id="phoneNumber"
          value={phoneNumber}
          inputMode="tel"
          onChange={(event) => setPhoneNumber(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4"
        />
        <PreferenceText id="location" label="Location" value={preferences.location ?? ''} onChange={(location) => setPreferences((current) => ({ ...current, location }))} />
        <PreferenceText id="budget" label="Budget" value={preferences.budget ?? ''} onChange={(budget) => setPreferences((current) => ({ ...current, budget }))} />
        <PreferenceText id="occasion" label="Occasion" value={preferences.occasion ?? ''} onChange={(occasion) => setPreferences((current) => ({ ...current, occasion }))} />
        <PreferenceText id="style" label="Style" value={preferences.style ?? ''} onChange={(style) => setPreferences((current) => ({ ...current, style }))} />
        <PreferenceText id="finish" label="Finish" value={preferences.finish ?? ''} onChange={(finish) => setPreferences((current) => ({ ...current, finish }))} />
        <NailPreferenceFields title="Shapes" options={SUGGESTED_SHAPES} selected={preferences.shapes} onToggle={(value) => toggle('shapes', value)} />
        <NailPreferenceFields title="Lengths" options={SUGGESTED_LENGTHS} selected={preferences.lengths} onToggle={(value) => toggle('lengths', value)} />
        <NailPreferenceFields title="Colors" options={SUGGESTED_COLORS} selected={preferences.colors} onToggle={(value) => toggle('colors', value)} />
        <div className="mt-3 flex gap-2">
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="Add a color"
            className="min-h-12 flex-1 rounded-2xl border border-[#e4d3cc] bg-white px-4"
          />
          <button type="button" onClick={addCustom} className="min-h-12 rounded-full px-4 text-sm font-semibold text-[#6e2c3a]">
            Add
          </button>
        </div>
        <label className="mt-4 block text-sm font-semibold" htmlFor="notes">
          Notes
        </label>
        <textarea
          id="notes"
          value={preferences.notes ?? ''}
          maxLength={300}
          onChange={(event) => setPreferences((current) => ({ ...current, notes: event.target.value }))}
          className="mt-1 min-h-24 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4 py-3"
        />
        <div className="mt-4">
          <PrimaryButton type="submit" pending={pending}>
            {pending ? 'Saving…' : 'Save profile'}
          </PrimaryButton>
        </div>
      </form>
      <button
        type="button"
        onClick={() => {
          void confirm({
            title: 'Sign out everywhere?',
            body: 'This browser and every other device using this account will be signed out.',
            confirmLabel: 'Sign out everywhere',
          }).then((accepted) => {
            if (accepted) void logoutAll()
          })
        }}
        className="mt-6 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a]"
      >
        Sign out everywhere
      </button>
      <AuthenticatorPanel />
    </Panel>
  )
}

function PreferenceText({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="mt-4 block text-sm font-semibold" htmlFor={id}>
      {label}
      <input id={id} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4" />
    </label>
  )
}
