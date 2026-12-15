import { describe, expect, it } from 'vitest'
import { imageIdFromUrl } from './uploads'

describe('imageIdFromUrl', () => {
  it('uses the image id at the end of a storage url, not the owner id', () => {
    const url = 'https://cdn.example/avatars/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg'
    expect(imageIdFromUrl(url)).toBe('22222222-2222-4222-8222-222222222222')
  })

  it('returns null when the url has no image id', () => {
    expect(imageIdFromUrl('https://cdn.example/portrait.jpg')).toBeNull()
    expect(imageIdFromUrl(null)).toBeNull()
  })
})
