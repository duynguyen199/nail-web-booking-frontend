import { describe, expect, it } from 'vitest'
import { pricedDesign } from './format'
import type { PortfolioImage } from './types'

function photo(service: PortfolioImage['service']): PortfolioImage {
  return {
    id: 'design-1',
    url: 'https://cdn.example/design.jpg',
    techId: 'tech-1',
    service,
  }
}

describe('pricedDesign', () => {
  it('uses only the service linked to that design', () => {
    const priced = pricedDesign(
      photo({
        id: 'offering-1',
        name: 'Gel manicure',
        description: 'Soft pink',
        price: 85,
        durationMinutes: 75,
        isActive: true,
      }),
    )
    expect(priced).toEqual({
      serviceName: 'Gel manicure',
      description: 'Soft pink',
      price: 85,
      durationMinutes: 75,
    })
  })

  it('does not invent a price when the design has no linked service', () => {
    expect(pricedDesign(photo(null))).toBeNull()
  })

  it('asks for a quote when the linked service is inactive or the numbers are unusable', () => {
    expect(pricedDesign(photo({ id: 'offering-1', name: 'Gel', price: 85, durationMinutes: 75, isActive: false }))).toBeNull()
    expect(pricedDesign(photo({ id: 'offering-1', name: 'Gel', price: -1, durationMinutes: 75, isActive: true }))).toBeNull()
    expect(pricedDesign(photo({ id: 'offering-1', name: 'Gel', price: 85, durationMinutes: 0, isActive: true }))).toBeNull()
    expect(pricedDesign(photo({ id: 'offering-1', name: '   ', price: 85, durationMinutes: 75, isActive: true }))).toBeNull()
  })
})
