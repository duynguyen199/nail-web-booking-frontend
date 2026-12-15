import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DesignRemovedPlaceholder } from './ui'

describe('DesignRemovedPlaceholder', () => {
  it('shows the removed-design placeholder', () => {
    render(<DesignRemovedPlaceholder />)
    expect(screen.getByText('Design removed')).toBeTruthy()
  })
})
