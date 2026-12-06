import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { outfit } from '../../state/hooks'
import { HomePage } from '../HomePage'
import { OutfitSection } from './OutfitSection'

describe('„Dein Panda“ (PD-042, PD-077)', () => {
  it('offers every outfit from the start and switches the panda of the profile', () => {
    const { container } = render(<OutfitSection />)
    expect(screen.getByRole('heading', { name: 'Dein Panda' })).toBeTruthy()
    const classic = screen.getByRole('radio', { name: 'Panda ohne Kostüm' })
    const ninja = screen.getByRole('radio', { name: 'Panda im Ninja-Anzug' })
    const karate = screen.getByRole('radio', { name: 'Panda im Karateanzug' })
    expect(screen.getAllByRole('radio')).toHaveLength(9)
    expect(screen.getByRole('radio', { name: 'Panda mit Blüte im Haar' })).toBeTruthy()
    // Pictures only (PD-077): no visible names, the description is the tooltip.
    for (const option of container.querySelectorAll('.outfit-option')) {
      expect(option.querySelector('span')).toBeNull()
      expect(option.getAttribute('title')).toBe(option.querySelector('img')?.getAttribute('alt'))
    }
    expect((classic as HTMLInputElement).checked).toBe(true)
    expect((ninja as HTMLInputElement).disabled || (karate as HTMLInputElement).disabled).toBe(false)

    fireEvent.click(ninja)
    expect(outfit().getState().outfit).toBe('ninja')
    expect((ninja as HTMLInputElement).checked).toBe(true)
    // The pictures show the outfits themselves.
    expect(screen.getByRole<HTMLImageElement>('img', { name: 'Panda im Ninja-Anzug' }).src).toContain(
      'panda-ninja-south',
    )
    outfit().getState().setOutfit('classic')
  })

  it('is on the start page too, so a child can switch without opening the settings', () => {
    render(<HomePage unknownRoute={false} />)
    expect(screen.getByRole('heading', { name: 'Dein Panda' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Panda mit Blüte im Haar' }))
    expect(outfit().getState().outfit).toBe('girl')
    outfit().getState().setOutfit('classic')
  })
})
