import { describe, expect, it } from 'vitest'
import { designVisible, isCoverPhoto, type GalleryItem } from './gallery'
import type { PublicDesign, PublicTechnician } from './types'

const technician: PublicTechnician = {
  id: 'profile-1',
  userId: 'tech-1',
  username: 'rosa',
  businessName: 'Rosa Nails',
  description: 'Deep color',
  bio: null,
  profilePictureUrl: null,
  coverImageUrl: null,
  yearOfExp: 4,
  specialties: ['gel', 'bridal'],
  location: 'Queens',
  ratingAvg: 4.7,
  portfolio: [],
}

function design(price: number | null, name = 'Gel manicure'): PublicDesign {
  return {
    id: 'design-1',
    techId: 'tech-1',
    key: 'portfolio/blush.jpg',
    url: 'https://cdn.example/blush.jpg',
    createdAt: '2026-12-01T15:00:00.000Z',
    service:
      price === null
        ? null
        : {
            id: 'offer-1',
            serviceId: 'svc-1',
            techId: 'tech-1',
            name,
            description: 'Glossy finish',
            price,
            durationMinutes: 75,
            isActive: true,
          },
    photos: [],
  }
}

function item(price: number | null, tech: PublicTechnician = technician): GalleryItem {
  return { design: design(price), technician: tech }
}

describe('designVisible', () => {
  it('matches a technician, location, style, and price from the published design', () => {
    expect(designVisible(item(85), { query: 'rosa', location: 'Queens', price: '50-100', style: 'gel', duration: '45-90' })).toBe(true)
    expect(designVisible(item(85), { query: 'brooklyn', location: '', price: '', style: '', duration: '' })).toBe(false)
    expect(designVisible(item(40), { query: '', location: '', price: 'under-50', style: '', duration: '' })).toBe(true)
    expect(designVisible(item(null), { query: '', location: '', price: 'quote', style: '', duration: '' })).toBe(true)
    expect(designVisible(item(85), { query: '', location: '', price: 'quote', style: '', duration: '' })).toBe(false)
    expect(designVisible(item(85), { query: '', location: '', price: '', style: '', duration: 'under-45' })).toBe(false)
  })

  it('keeps an unpriced design out of a price band', () => {
    expect(designVisible(item(null), { query: '', location: '', price: 'over-100', style: 'bridal', duration: '' })).toBe(false)
  })
})

describe('isCoverPhoto', () => {
  it('treats the design url as the cover clients see first', () => {
    const look = { url: 'https://cdn.example/blush.jpg', key: 'portfolio/blush.jpg' }
    expect(isCoverPhoto(look, { url: look.url })).toBe(true)
    expect(isCoverPhoto(look, { url: 'https://cdn.example/portfolio/blush.jpg' })).toBe(true)
    expect(isCoverPhoto(look, { url: 'https://cdn.example/other.jpg' })).toBe(false)
    expect(isCoverPhoto(look, { url: null })).toBe(false)
  })
})
