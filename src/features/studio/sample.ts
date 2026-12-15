import { slugify } from './format'
import type { PortfolioImage, StudioData } from './types'

const techUserId = 'd47c3ff5-c0f9-48ee-83ec-8830d7f7282f'

function photo(
  id: string,
  file: string,
  service: PortfolioImage['service'],
): PortfolioImage {
  return {
    id,
    techId: techUserId,
    key: `portfolio/${file}.svg`,
    url: `/studio/${file}.svg`,
    createdAt: '2026-12-15T15:00:00.000Z',
    service,
  }
}

const sample: StudioData = {
  sample: true,
  profile: {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    userId: techUserId,
    bio: 'Soft glam and bridal nails.',
    user: {
      id: techUserId,
      username: 'Maya Lin',
    },
  },
  photos: [
    photo('7c9e6679-7425-40de-944b-e07fc1f90ae7', 'blush', {
      id: '8f14e45e-ceea-467a-9a36-dedd4bf1d7f1',
      serviceId: '1413fa94-b292-4b02-8ab0-4f03942f72a9',
      techId: techUserId,
      name: 'Gel manicure with art',
      description: 'Shape, color, and hand-painted detail.',
      price: 85,
      durationMinutes: 75,
      isActive: true,
    }),
    photo('11111111-2222-4333-8444-555555555555', 'ink', {
      id: '22222222-3333-4444-8555-666666666666',
      serviceId: '33333333-4444-4555-8666-777777777777',
      techId: techUserId,
      name: 'Acrylic set',
      description: 'Full set with a dark finish.',
      price: 120,
      durationMinutes: 150,
      isActive: true,
    }),
    photo('33333333-4444-4555-8666-777777777777', 'french', {
      name: 'French tips',
      price: 60,
      durationMinutes: 45,
      isActive: false,
    }),
    photo('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'chrome', null),
    photo('bbbbbbbb-cccc-4ddd-8eee-ffffffffffff', 'broken-price', {
      name: 'Broken price',
      price: -20,
      durationMinutes: 60,
      isActive: true,
    }),
    photo('cccccccc-dddd-4eee-8fff-111111111111', 'broken-time', {
      name: 'Broken time',
      price: 40,
      durationMinutes: 0,
      isActive: true,
    }),
  ],
}

export function sampleStudio(slug: string): StudioData | null {
  const wanted = slugify(slug)
  const username = sample.profile.user.username
  const matches =
    slugify(username) === wanted ||
    username.toLowerCase() === slug.trim().toLowerCase() ||
    sample.profile.id === slug.trim() ||
    sample.profile.userId === slug.trim() ||
    sample.profile.user.id === slug.trim()
  return matches ? sample : null
}
