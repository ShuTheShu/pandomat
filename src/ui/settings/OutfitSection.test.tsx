import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { outfit } from '../../state/hooks'
import { HomePage } from '../HomePage'
import { OutfitSection } from './OutfitSection'

describe('„Dein Panda“ (PD-042)', () => {
  it('offers every outfit from the start and switches the panda of the profile', () => {
    render(<OutfitSection />)
    expect(screen.getByRole('heading', { name: 'Dein Panda' })).toBeTruthy()
    const classic = screen.getByRole('radio', { name: 'Klassisch' })
    const ninja = screen.getByRole('radio', { name: 'Ninja' })
    const karate = screen.getByRole('radio', { name: 'Karate' })
    expect(screen.getByRole('radio', { name: 'Panda-Mädchen' })).toBeTruthy()
    expect((classic as HTMLInputElement).checked).toBe(true)
    expect((ninja as HTMLInputElement).disabled || (karate as HTMLInputElement).disabled).toBe(false)

    fireEvent.click(ninja)
    expect(outfit().getState().outfit).toBe('ninja')
    expect((ninja as HTMLInputElement).checked).toBe(true)
    // The preview pictures show the outfits themselves.
    const pictures = screen.getAllByRole<HTMLImageElement>('presentation')
    expect(pictures.some((img) => img.src.includes('panda-ninja-south'))).toBe(true)
    outfit().getState().setOutfit('classic')
  })

  it('is on the start page too, so a child can switch without opening the settings', () => {
    render(<HomePage unknownRoute={false} />)
    expect(screen.getByRole('heading', { name: 'Dein Panda' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Panda-Mädchen' }))
    expect(outfit().getState().outfit).toBe('girl')
    outfit().getState().setOutfit('classic')
  })
})
