import { describe, expect, it } from 'vitest'
import { movePhoto } from './photos'

describe('movePhoto', () => {
  it('reorders without dropping or duplicating a photo', () => {
    expect(movePhoto(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(movePhoto(['a', 'b', 'c'], 'a', -1)).toBeNull()
    expect(movePhoto(['a', 'b'], 'a', 1)).toEqual(['b', 'a'])
  })
})
