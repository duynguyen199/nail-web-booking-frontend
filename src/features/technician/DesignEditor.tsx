import { useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { useConfirm } from '../confirmContext'
import { archiveDesign, deleteDesign, publishDesign, saveDesignDetails } from './api'
import type { DesignAudience, DesignPublication, PortfolioDesign } from './types'

const fieldClass = 'mt-1 min-h-12 w-full rounded-2xl border border-[#e4d3cc] bg-white px-4'

export function DesignEditor({ design, onChanged }: { design: PortfolioDesign; onChanged: () => Promise<void> }) {
  const confirm = useConfirm()
  const [name, setName] = useState(design.name ?? '')
  const [description, setDescription] = useState(design.description ?? '')
  const [shape, setShape] = useState(design.shape ?? '')
  const [length, setLength] = useState(design.length ?? '')
  const [colors, setColors] = useState((design.colors ?? []).join(', '))
  const [technique, setTechnique] = useState(design.technique ?? '')
  const [finish, setFinish] = useState(design.finish ?? '')
  const [style, setStyle] = useState(design.style ?? '')
  const [occasion, setOccasion] = useState(design.occasion ?? '')
  const [audience, setAudience] = useState<DesignAudience>(design.audience ?? 'PUBLIC')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const publication: DesignPublication = design.publication ?? 'PUBLISHED'

  async function save(nextPublication?: DesignPublication) {
    setPending(true)
    setError(null)
    try {
      await saveDesignDetails(design.id, {
        name: name.trim(),
        description: description.trim(),
        shape: shape.trim(),
        length: length.trim(),
        colors: colors.split(',').map((color) => color.trim()).filter(Boolean),
        technique: technique.trim(),
        finish: finish.trim(),
        style: style.trim(),
        occasion: occasion.trim(),
        audience,
        ...(nextPublication ? { publication: nextPublication } : {}),
      })
      await onChanged()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The look details could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function setStatus(action: 'publish' | 'archive') {
    setPending(true)
    setError(null)
    try {
      if (action === 'publish') await publishDesign(design.id)
      else await archiveDesign(design.id)
      await onChanged()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The look could not be updated.'))
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    const accepted = await confirm({
      title: 'Delete this look?',
      body: 'It leaves your portfolio. Appointments that already used it keep their booked price and time.',
      confirmLabel: 'Delete look',
    })
    if (!accepted) return
    setPending(true)
    setError(null)
    try {
      await deleteDesign(design.id)
      await onChanged()
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The look could not be deleted.'))
      setPending(false)
    }
  }

  return (
    <div className="mt-4 border-t border-[#e4d3cc] pt-4">
      <p className="text-sm font-semibold text-[#6e2c3a]">
        {publication === 'DRAFT' ? 'Draft' : publication === 'ARCHIVED' ? 'Archived' : 'Published'} · {audience === 'PRIVATE' ? 'Private' : 'Public'}
      </p>
      {error ? <p className="mt-2 text-sm text-[#6e2c3a]">{error}</p> : null}
      <label className="mt-3 block text-sm font-semibold" htmlFor={`name-${design.id}`}>
        Name
        <input id={`name-${design.id}`} value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
      </label>
      <label className="mt-3 block text-sm font-semibold" htmlFor={`description-${design.id}`}>
        Description
        <textarea id={`description-${design.id}`} value={description} onChange={(event) => setDescription(event.target.value)} className={`${fieldClass} min-h-24 py-3`} />
      </label>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField id={`shape-${design.id}`} label="Shape" value={shape} onChange={setShape} />
        <TextField id={`length-${design.id}`} label="Length" value={length} onChange={setLength} />
        <TextField id={`technique-${design.id}`} label="Technique" value={technique} onChange={setTechnique} />
        <TextField id={`finish-${design.id}`} label="Finish" value={finish} onChange={setFinish} />
        <TextField id={`style-${design.id}`} label="Style" value={style} onChange={setStyle} />
        <TextField id={`occasion-${design.id}`} label="Occasion" value={occasion} onChange={setOccasion} />
      </div>
      <label className="mt-3 block text-sm font-semibold" htmlFor={`colors-${design.id}`}>
        Colors
        <input id={`colors-${design.id}`} value={colors} onChange={(event) => setColors(event.target.value)} placeholder="nude, chrome" className={fieldClass} />
      </label>
      <label className="mt-3 block text-sm font-semibold" htmlFor={`audience-${design.id}`}>
        Who can see it
        <select id={`audience-${design.id}`} value={audience} onChange={(event) => setAudience(event.target.value as DesignAudience)} className={fieldClass}>
          <option value="PUBLIC">Public</option>
          <option value="PRIVATE">Private</option>
        </select>
      </label>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button type="button" disabled={pending} onClick={() => void save()} className="min-h-11 rounded-full bg-[#6e2c3a] text-sm font-semibold text-[#f6f0ea] disabled:opacity-60">
          Save details
        </button>
        <button type="button" disabled={pending} onClick={() => void save('DRAFT')} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
          Save as draft
        </button>
        {publication === 'ARCHIVED' ? (
          <button type="button" disabled={pending} onClick={() => void setStatus('publish')} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
            Restore
          </button>
        ) : (
          <button type="button" disabled={pending} onClick={() => void setStatus('publish')} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
            Publish
          </button>
        )}
        {publication === 'ARCHIVED' ? null : (
          <button type="button" disabled={pending} onClick={() => void setStatus('archive')} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
            Archive
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => void remove()} className="min-h-11 rounded-full border border-[#c48b93] text-sm font-semibold text-[#6e2c3a] disabled:opacity-60">
          Delete
        </button>
      </div>
      <p className="mt-2 text-sm text-[#6d5b55]">A deleted look cannot be restored. Archive it if you may want it back.</p>
    </div>
  )
}

function TextField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-semibold" htmlFor={id}>
      {label}
      <input id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
    </label>
  )
}
