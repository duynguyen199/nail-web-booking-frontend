import { lazy, type ComponentType } from 'react'

export function loadPage(importer: () => Promise<Record<string, ComponentType>>, name: string) {
  return lazy(async () => {
    const mod = await importer()
    const component = mod[name]
    if (!component) throw new Error(`Missing page ${name}`)
    return { default: component }
  })
}
