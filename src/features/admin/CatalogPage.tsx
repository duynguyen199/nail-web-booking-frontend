import { useEffect, useState, type FormEvent } from 'react'
import { authErrorMessage } from '../auth/api'
import { useConfirm } from '../confirmContext'
import { assignCategory, createCategory, deleteCategory, listCategories, listServices, updateCategory } from './api'
import { Alert, Notice, Panel, PrimaryButton, QuietButton, fieldClass } from './ui'
import type { CatalogService, ServiceCategory } from './types'

export function CatalogPage() {
  const confirm = useConfirm()
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [services, setServices] = useState<CatalogService[]>([])
  const [drafts, setDrafts] = useState<Record<string, { name: string; description: string }>>({})
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([listCategories(), listServices()])
      .then(([categoryPage, servicePage]) => {
        if (!active) return
        setCategories(categoryPage.data)
        setServices(servicePage.data)
        setDrafts(Object.fromEntries(categoryPage.data.map((category) => [category.id, { name: category.name, description: category.description ?? '' }])))
        setAssignments(Object.fromEntries(servicePage.data.map((service) => [service.id, service.categoryId ?? ''])))
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'The catalog could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function remember(category: ServiceCategory) {
    setCategories((current) => {
      const exists = current.some((item) => item.id === category.id)
      const next = exists ? current.map((item) => (item.id === category.id ? category : item)) : [category, ...current]
      return next
    })
    setDrafts((current) => ({ ...current, [category.id]: { name: category.name, description: category.description ?? '' } }))
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 80) {
      setError('A category name must be 2 to 80 characters.')
      return
    }
    if (description.trim().length > 300) {
      setError('A description must be 300 characters or fewer.')
      return
    }
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      const created = await createCategory({ name: trimmed, ...(description.trim() ? { description: description.trim() } : {}) })
      remember(created)
      setName('')
      setDescription('')
      setNotice('Category saved.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The category could not be saved.'))
    } finally {
      setPending(false)
    }
  }

  async function onSave(category: ServiceCategory) {
    const draft = drafts[category.id]
    const nextName = draft?.name.trim() ?? ''
    if (nextName.length < 2 || nextName.length > 80) {
      setError('A category name must be 2 to 80 characters.')
      return
    }
    if ((draft?.description.trim().length ?? 0) > 300) {
      setError('A description must be 300 characters or fewer.')
      return
    }
    setBusyId(category.id)
    setError(null)
    try {
      const updated = await updateCategory(category.id, {
        name: nextName,
        description: draft?.description.trim() ? draft.description.trim() : null,
      })
      remember(updated)
      setNotice('Category saved.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The category could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  async function onActive(category: ServiceCategory, isActive: boolean) {
    setBusyId(category.id)
    setError(null)
    try {
      remember(await updateCategory(category.id, { isActive }))
      setNotice(isActive ? 'Category activated.' : 'Category deactivated.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The category could not be updated.'))
    } finally {
      setBusyId(null)
    }
  }

  async function onDelete(category: ServiceCategory) {
    const accepted = await confirm({
      title: 'Delete this category?',
      body: 'This only works when no service still uses it.',
      confirmLabel: 'Delete category',
    })
    if (!accepted) return
    setBusyId(category.id)
    setError(null)
    try {
      await deleteCategory(category.id)
      setCategories((current) => current.filter((item) => item.id !== category.id))
      setNotice('Category deleted.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The category could not be deleted.'))
    } finally {
      setBusyId(null)
    }
  }

  async function onAssign(service: CatalogService) {
    const selected = assignments[service.id] ?? ''
    setBusyId(service.id)
    setError(null)
    try {
      const saved = await assignCategory(service.id, selected || null)
      setServices((current) => current.map((item) => (item.id === service.id ? { ...item, categoryId: saved.categoryId } : item)))
      setAssignments((current) => ({ ...current, [service.id]: saved.categoryId ?? '' }))
      const categoryPage = await listCategories()
      setCategories(categoryPage.data)
      setNotice('Service category saved.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The service category could not be saved.'))
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <Panel title="Catalog">
        <p className="text-[#6d5b55]">Loading the catalog…</p>
      </Panel>
    )
  }

  const activeCategories = categories.filter((category) => category.isActive)

  return (
    <Panel title="Catalog" lede="Categories group catalog services. A service does not need a category.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <form onSubmit={onCreate} className="rounded-3xl bg-[#fffaf7] px-4 py-4" noValidate>
        <label className="block text-sm font-semibold" htmlFor="category-name">
          New category
          <input id="category-name" value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
        </label>
        <label className="mt-3 block text-sm font-semibold" htmlFor="category-description">
          Description
          <textarea
            id="category-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={`${fieldClass} min-h-20 py-3`}
          />
        </label>
        <div className="mt-3">
          <PrimaryButton type="submit" pending={pending}>
            {pending ? 'Saving…' : 'Create category'}
          </PrimaryButton>
        </div>
      </form>
      <ul className="mt-4 space-y-3">
        {categories.map((category) => {
          const draft = drafts[category.id] ?? { name: category.name, description: category.description ?? '' }
          return (
            <li key={category.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
              <p className="text-sm font-semibold text-[#6e2c3a]">{category.isActive ? 'Active' : 'Inactive'} · {category.serviceCount} services</p>
              <label className="mt-2 block text-sm font-semibold" htmlFor={`category-${category.id}`}>
                Name
                <input
                  id={`category-${category.id}`}
                  value={draft.name}
                  onChange={(event) => setDrafts((current) => ({ ...current, [category.id]: { ...draft, name: event.target.value } }))}
                  className={fieldClass}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold" htmlFor={`category-description-${category.id}`}>
                Description
                <textarea
                  id={`category-description-${category.id}`}
                  value={draft.description}
                  onChange={(event) => setDrafts((current) => ({ ...current, [category.id]: { ...draft, description: event.target.value } }))}
                  className={`${fieldClass} min-h-20 py-3`}
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <QuietButton disabled={busyId === category.id} onClick={() => void onSave(category)}>
                  Save
                </QuietButton>
                <QuietButton disabled={busyId === category.id} onClick={() => void onActive(category, !category.isActive)}>
                  {category.isActive ? 'Deactivate' : 'Activate'}
                </QuietButton>
                {category.serviceCount === 0 ? (
                  <QuietButton disabled={busyId === category.id} onClick={() => void onDelete(category)}>
                    Delete
                  </QuietButton>
                ) : (
                  <p className="text-sm text-[#6d5b55]">Deactivate this category instead of deleting it.</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <h2 className="mt-6 text-lg font-bold text-[#6e2c3a]">Services</h2>
      <ul className="mt-3 space-y-3">
        {services.map((service) => (
          <li key={service.id} className="rounded-3xl bg-[#fffaf7] px-4 py-4">
            <p className="font-semibold">{service.name}</p>
            {!service.isActive ? <p className="mt-1 text-sm text-[#6d5b55]">This catalog service is not available.</p> : null}
            <label className="mt-3 block text-sm font-semibold" htmlFor={`service-${service.id}`}>
              Category
              <select
                id={`service-${service.id}`}
                value={assignments[service.id] ?? ''}
                onChange={(event) => setAssignments((current) => ({ ...current, [service.id]: event.target.value }))}
                className={fieldClass}
              >
                <option value="">No category</option>
                {activeCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3">
              <QuietButton disabled={busyId === service.id} onClick={() => void onAssign(service)}>
                Save category
              </QuietButton>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
