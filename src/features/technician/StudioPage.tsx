import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AuthApiError, authErrorMessage } from '../auth/api'
import { useAuth } from '../auth/context'
import { useConfirm } from '../confirmContext'
import { imageIdFromUrl } from '../uploads'
import { createTechnician, deletePhoto, getMyTechnician, saveTechnician, uploadAvatar, uploadCover } from './api'
import { buildSchedule, readSchedule } from './schedule'
import { approvalCopy, dayLabel, emptyHours, photoFileError, readHours, validPhone, validWebsite, validZone } from './studio'
import { Alert, Notice, Panel, PrimaryButton, ProgressBar, fieldClass } from './ui'
import { SUGGESTED_SPECIALTIES, WEEKDAYS, type TechnicianProfile, type Weekday } from './types'

export function StudioPage() {
  const auth = useAuth()
  const confirm = useConfirm()
  const [profile, setProfile] = useState<TechnicianProfile | null>(null)
  const [missing, setMissing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [businessName, setBusinessName] = useState('')
  const [location, setLocation] = useState('')
  const [yearOfExp, setYearOfExp] = useState('0')
  const [bio, setBio] = useState('')
  const [description, setDescription] = useState('')
  const [specialties, setSpecialties] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  const [bufferMinutes, setBufferMinutes] = useState('15')
  const [timeZone, setTimeZone] = useState('America/New_York')
  const [hours, setHours] = useState<Record<Weekday, string>>(emptyHours)
  const [instagram, setInstagram] = useState('')
  const [facebook, setFacebook] = useState('')
  const [tiktok, setTiktok] = useState('')
  const [website, setWebsite] = useState('')
  const [phoneNumber, setPhoneNumber] = useState(auth.user?.phoneNumber ?? '')
  const [email, setEmail] = useState(auth.user?.email ?? '')
  const [pending, setPending] = useState(false)
  const [uploadRatio, setUploadRatio] = useState<number | null>(null)
  const [uploadLabel, setUploadLabel] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<{ kind: 'profile' | 'cover'; src: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    getMyTechnician()
      .then((next) => {
        if (!active) return
        applyProfile(next)
      })
      .catch((reason: unknown) => {
        if (!active) return
        if (reason instanceof AuthApiError && reason.status === 404) {
          setMissing(true)
          return
        }
        setError(authErrorMessage(reason, 'Your studio could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function applyProfile(next: TechnicianProfile) {
    setProfile(next)
    setMissing(false)
    setBusinessName(next.businessName ?? '')
    setLocation(next.location ?? '')
    setYearOfExp(String(next.yearOfExp))
    setBio(next.bio ?? '')
    setDescription(next.description ?? '')
    setSpecialties(next.specialties)
    setBufferMinutes(String(next.bufferMinutes))
    setTimeZone(next.timeZone ?? 'America/New_York')
    setHours(readHours(next.workingHours))
    setInstagram(next.socialLinks.instagram ?? '')
    setFacebook(next.socialLinks.facebook ?? '')
    setTiktok(next.socialLinks.tiktok ?? '')
    setWebsite(next.socialLinks.website ?? '')
    setPhoneNumber(next.phoneNumber)
    setEmail(next.email)
  }

  function toggleSpecialty(value: string) {
    setSpecialties((current) => {
      if (current.includes(value)) return current.filter((item) => item !== value)
      if (current.length >= 20) return current
      return [...current, value]
    })
  }

  function addSpecialty() {
    const value = custom.trim().toLowerCase()
    if (!value) return
    if (value.length > 40) {
      setError('Each specialty must be 40 characters or fewer.')
      return
    }
    if (specialties.length >= 20) {
      setError('You can save up to 20 specialties.')
      return
    }
    if (!specialties.includes(value)) setSpecialties((current) => [...current, value])
    setCustom('')
    setError(null)
  }

  async function onPhoto(kind: 'profile' | 'cover', file: File | undefined) {
    if (!file || !profile) return
    setSaved(false)
    const problem = photoFileError(file)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    const preview = URL.createObjectURL(file)
    setLocalPreview({ kind, src: preview })
    setUploadLabel(kind === 'cover' ? 'Cover photo' : 'Profile photo')
    setUploadRatio(0)
    try {
      if (kind === 'cover') await uploadCover(file, setUploadRatio)
      else await uploadAvatar(file, setUploadRatio)
      applyProfile(await getMyTechnician())
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be uploaded. The previous photo is still in place.'))
    } finally {
      URL.revokeObjectURL(preview)
      setLocalPreview(null)
      setUploadRatio(null)
      setUploadLabel(null)
    }
  }

  async function onRemovePhoto(kind: 'profile' | 'cover') {
    const url = kind === 'cover' ? profile?.coverImageUrl : profile?.profilePictureUrl || profile?.avatarUrl
    const id = imageIdFromUrl(url)
    if (!id) {
      setError('Upload a new photo to replace this one.')
      return
    }
    const accepted = await confirm({
      title: kind === 'cover' ? 'Remove the cover photo?' : 'Remove the profile photo?',
      body: 'You can upload another one after it is deleted.',
      confirmLabel: 'Remove photo',
    })
    if (!accepted) return
    setError(null)
    try {
      await deletePhoto(id)
      applyProfile(await getMyTechnician())
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The photo could not be removed.'))
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaved(false)
    const name = businessName.trim()
    if (name.length > 80) {
      setError('The business name must be 80 characters or fewer.')
      return
    }
    if (location.trim().length > 120) {
      setError('Location must be 120 characters or fewer.')
      return
    }
    if (bio.trim().length > 500 || description.trim().length > 500) {
      setError('Bio and description must be 500 characters or fewer.')
      return
    }
    const years = Number(yearOfExp)
    if (!Number.isInteger(years) || years < 0 || years > 80) {
      setError('Years of experience must be a whole number from 0 to 80.')
      return
    }
    const buffer = Number(bufferMinutes)
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 180) {
      setError('Buffer time must be a whole number of minutes from 0 to 180.')
      return
    }
    if (!validZone(timeZone)) {
      setError('Use a time zone name such as America/New_York.')
      return
    }
    if (!validPhone(phoneNumber)) {
      setError('Use a phone number with the country code, such as +12025550123.')
      return
    }
    if (!validWebsite(website)) {
      setError('Website must be a full http or https address.')
      return
    }
    for (const link of [instagram, facebook, tiktok]) {
      if (link.trim().length > 200) {
        setError('Social links must be 200 characters or fewer.')
        return
      }
    }
    const stored = readSchedule(profile?.workingHours)
    const parsedHours = buildSchedule({
      hours,
      timeZone: timeZone.trim(),
      holidays: stored.holidays,
      vacations: stored.vacations,
    })
    if (parsedHours.error) {
      setError(parsedHours.error)
      return
    }
    const input = {
      businessName: name || null,
      description: description.trim() || null,
      bio: bio.trim() || null,
      yearOfExp: years,
      specialties,
      location: location.trim() || null,
      timeZone: timeZone.trim(),
      socialLinks: {
        instagram: instagram.trim() || null,
        facebook: facebook.trim() || null,
        tiktok: tiktok.trim() || null,
        website: website.trim() || null,
      },
      bufferMinutes: buffer,
      workingHours: parsedHours.document,
    }
    setError(null)
    setPending(true)
    try {
      if (auth.user && phoneNumber.trim() !== auth.user.phoneNumber) {
        await auth.updateProfile({ phoneNumber: phoneNumber.trim() })
      }
      const next = missing || !profile ? await createTechnician(auth.user?.id ?? '', input) : await saveTechnician(input)
      applyProfile(next)
      setSaved(true)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'Your studio could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return (
      <Panel title="Studio">
        <p className="text-[#6d5b55]">Loading your studio…</p>
      </Panel>
    )
  }

  const status = approvalCopy(profile?.technicianStatus ?? auth.user?.technicianStatus ?? 'PENDING')
  const portrait = localPreview?.kind === 'profile' ? localPreview.src : profile?.profilePictureUrl || profile?.avatarUrl
  const cover = localPreview?.kind === 'cover' ? localPreview.src : profile?.coverImageUrl

  return (
    <Panel
      title="Studio"
      lede="Your business profile, approval, and photos. Clients only see this studio after an administrator approves it."
    >
      <div className="mb-4 rounded-3xl bg-[#fffaf7] px-4 py-4">
        <p className="text-sm font-semibold text-[#6e2c3a]">{status.title}</p>
        <p className="mt-1 text-sm leading-5 text-[#6d5b55]">{status.detail}</p>
        {profile?.username ? (
          <Link to={`/studio/${encodeURIComponent(profile.username)}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#6e2c3a]">
            Preview public studio
          </Link>
        ) : null}
        {profile && profile.technicianStatus !== 'APPROVED' ? (
          <p className="mt-2 text-sm leading-5 text-[#6d5b55]">Clients cannot open this studio until an administrator approves it.</p>
        ) : null}
      </div>
      <Alert message={error} />
      {saved ? (
        <div className="mb-3">
          <Notice>Saved.</Notice>
        </div>
      ) : null}
      <div className="overflow-hidden rounded-3xl bg-[#fffaf7]">
        {cover ? (
          <img src={cover} alt="" className="aspect-[2/1] w-full object-cover" />
        ) : (
          <div className="flex aspect-[2/1] items-center justify-center bg-[#f4e4e6] text-sm text-[#6e2c3a]">Cover photo</div>
        )}
        <div className="flex items-center gap-4 px-4 py-4">
          {portrait ? (
            <img src={portrait} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#f4e4e6] text-sm text-[#6e2c3a]">Photo</div>
          )}
          <div className="flex flex-1 flex-col gap-2">
            <FileButton label="Profile photo" disabled={!profile} onFile={(file) => void onPhoto('profile', file)} />
            <FileButton label="Cover photo" disabled={!profile} onFile={(file) => void onPhoto('cover', file)} />
            {profile?.profilePictureUrl || profile?.avatarUrl ? (
              <button type="button" onClick={() => void onRemovePhoto('profile')} className="min-h-11 text-left text-sm font-semibold text-[#6e2c3a]">
                Remove profile photo
              </button>
            ) : null}
            {profile?.coverImageUrl ? (
              <button type="button" onClick={() => void onRemovePhoto('cover')} className="min-h-11 text-left text-sm font-semibold text-[#6e2c3a]">
                Remove cover photo
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {!profile ? (
        <p className="mt-2 text-sm text-[#6d5b55]">Save the studio before uploading photos. Cover photos need a profile.</p>
      ) : (
        <p className="mt-2 text-sm text-[#6d5b55]">JPEG, PNG, or WebP up to 5 MB.</p>
      )}
      {uploadLabel ? <p className="mt-2 text-sm text-[#6d5b55]">{uploadLabel}</p> : null}
      <ProgressBar ratio={uploadRatio} />
      <form onSubmit={onSubmit} className="mt-4" noValidate>
        <Field id="businessName" label="Business name" value={businessName} onChange={setBusinessName} />
        <Field id="location" label="Location" value={location} onChange={setLocation} />
        <Field id="yearOfExp" label="Years of experience" value={yearOfExp} onChange={setYearOfExp} inputMode="numeric" />
        <label className="mt-4 block text-sm font-semibold" htmlFor="bio">
          Bio
        </label>
        <textarea id="bio" value={bio} onChange={(event) => setBio(event.target.value)} className={`${fieldClass} min-h-24 py-3`} />
        <label className="mt-4 block text-sm font-semibold" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={`${fieldClass} min-h-24 py-3`}
        />
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Specialties</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[...SUGGESTED_SPECIALTIES, ...specialties.filter((item) => !SUGGESTED_SPECIALTIES.includes(item))].map((option) => {
              const on = specialties.includes(option)
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSpecialty(option)}
                  className={`min-h-11 rounded-full px-4 text-sm font-semibold ${
                    on ? 'bg-[#6e2c3a] text-[#f6f0ea]' : 'border border-[#e4d3cc] bg-white text-[#2c211c]'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="mt-3 flex gap-2">
          <input
            id="specialty"
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            className={fieldClass}
            placeholder="Add a specialty"
          />
          <button type="button" onClick={addSpecialty} className="min-h-12 rounded-full border border-[#c48b93] px-4 text-sm font-semibold text-[#6e2c3a]">
            Add
          </button>
        </div>
        <Field id="bufferMinutes" label="Buffer between appointments (minutes)" value={bufferMinutes} onChange={setBufferMinutes} inputMode="numeric" />
        <Field id="timeZone" label="Time zone" value={timeZone} onChange={setTimeZone} />
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Hours</legend>
          <p className="mt-1 text-sm text-[#6d5b55]">Use 09:00-17:00, or leave a day blank when you are closed.</p>
          {WEEKDAYS.map((day) => (
            <Field key={day} id={day} label={dayLabel(day)} value={hours[day]} onChange={(value) => setHours((current) => ({ ...current, [day]: value }))} />
          ))}
        </fieldset>
        <Field id="instagram" label="Instagram" value={instagram} onChange={setInstagram} />
        <Field id="facebook" label="Facebook" value={facebook} onChange={setFacebook} />
        <Field id="tiktok" label="TikTok" value={tiktok} onChange={setTiktok} />
        <Field id="website" label="Website" value={website} onChange={setWebsite} />
        <Field id="phoneNumber" label="Phone" value={phoneNumber} onChange={setPhoneNumber} inputMode="tel" />
        <p className="mt-2 text-sm text-[#6d5b55]">{email}</p>
        <div className="mt-4">
          <PrimaryButton type="submit" pending={pending}>
            {pending ? 'Saving…' : missing || !profile ? 'Create studio' : 'Save studio'}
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
            if (accepted) void auth.logoutAll()
          })
        }}
        className="mt-6 min-h-12 w-full rounded-full border border-[#c48b93] text-base font-semibold text-[#6e2c3a]"
      >
        Sign out everywhere
      </button>
    </Panel>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  inputMode?: 'numeric' | 'tel'
}) {
  return (
    <label className="mt-4 block text-sm font-semibold" htmlFor={id}>
      {label}
      <input id={id} value={value} inputMode={inputMode} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
    </label>
  )
}

function FileButton({ label, disabled, onFile }: { label: string; disabled: boolean; onFile: (file: File | undefined) => void }) {
  return (
    <label
      className={`min-h-11 rounded-full border border-[#c48b93] px-4 py-2 text-center text-sm font-semibold text-[#6e2c3a] ${
        disabled ? 'opacity-50' : 'cursor-pointer'
      }`}
    >
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          onFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </label>
  )
}
