import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_GARDEN_STYLE } from '../../core/garden-style'
import { validateWorld } from '../../core/world'
import { gardenStyle } from '../../state/hooks'
import { GardenSection, PREVIEW_WORLD } from './GardenSection'

afterEach(() => {
  gardenStyle().getState().setStyle(DEFAULT_GARDEN_STYLE)
})

const group = (name: string) => screen.getByRole('group', { name })
const pressed = (name: string) =>
  Array.from(group(name).querySelectorAll('button[aria-pressed="true"]')).map((b) => b.textContent)

describe('„Garten“ in the settings (PD-068)', () => {
  it('shows the defaults: rocks up to three shapes, one bonsai shape, some decoration, mirrored bamboo', () => {
    render(<GardenSection />)
    expect(screen.getByRole('heading', { name: 'Garten' })).toBeTruthy()
    expect(pressed('Felsen')).toEqual(['Bis zu drei Formen je Level'])
    expect(pressed('Bonsais')).toEqual(['Immer gleich'])
    expect(pressed('Deko auf dem Boden')).toEqual(['Etwas'])
    expect(group('Deko auf dem Boden').querySelectorAll('button')).toHaveLength(5)
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'Bambus auch seitenverkehrt zeigen' }).checked,
    ).toBe(true)
  })

  it('changes the style of the device', () => {
    render(<GardenSection />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Alle Formen' })[1]!)
    fireEvent.click(screen.getByRole('button', { name: 'Sehr viel' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bambus auch seitenverkehrt zeigen' }))
    expect(gardenStyle().getState().style).toEqual({ rocks: 3, bonsais: 4, decor: 5, mirrorBamboo: false })
    expect(pressed('Bonsais')).toEqual(['Alle Formen'])
  })

  it('shows another example garden on request', () => {
    render(<GardenSection />)
    expect(screen.getByLabelText('Beispielgarten 1 in der gewählten Darstellung')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Anderes Beispiel' }))
    expect(screen.getByLabelText('Beispielgarten 2 in der gewählten Darstellung')).toBeTruthy()
  })

  it('previews a valid world with every object kind', () => {
    expect(validateWorld(PREVIEW_WORLD)).toEqual([])
    expect(PREVIEW_WORLD.bonsais.length).toBeGreaterThan(1)
  })
})
