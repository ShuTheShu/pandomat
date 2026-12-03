import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { t } from '../i18n'
import { DEFAULT_GARDEN_STYLE } from '../core/garden-style'
import { groundDecor, rockShape, sandTone } from '../render/garden'
import { gardenStyle, outfit } from '../state/hooks'
import { HERO_GARDEN, HERO_SEED, HERO_SIZE, HomeHero } from './HomeHero'

describe('start page hero (PD-044)', () => {
  afterEach(() => {
    act(() => {
      outfit().getState().setOutfit('classic')
      gardenStyle().getState().setStyle(DEFAULT_GARDEN_STYLE)
    })
  })

  it('shows the name as one heading in two colours, the slogan and the subtitle', () => {
    render(<HomeHero />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Pandomat' })
    expect(heading.querySelector('.wordmark-accent')?.textContent).toBe('mat')
    expect(t('app.wordmarkStart') + t('app.wordmarkEnd')).toBe(t('app.title'))
    expect(screen.getByText('Wenn … dann … Panda!')).toBeInTheDocument()
    expect(screen.getByText('Programmieren mit Automaten')).toBeInTheDocument()
  })

  it('draws the garden as decoration with the panda in the chosen outfit', () => {
    const { container } = render(<HomeHero />)
    const garden = container.querySelector('.hero-garden')
    expect(garden?.getAttribute('aria-hidden')).toBe('true')
    expect(garden?.querySelectorAll('.hero-cell')).toHaveLength(HERO_GARDEN.length)
    expect(garden?.querySelectorAll('img')).toHaveLength(HERO_GARDEN.filter((x) => x !== undefined).length)
    const panda = () => container.querySelector<HTMLImageElement>('.hero-thing.is-panda')
    expect(panda()?.getAttribute('src')).toMatch(/panda-south-happy/)
    act(() => {
      outfit().getState().setOutfit('ninja')
    })
    expect(panda()?.getAttribute('src')).toMatch(/panda-ninja-south-happy/)
  })

  it('draws sand, grain and the decoration of the garden style under the objects (PD-067 to PD-069)', () => {
    const { container } = render(<HomeHero />)
    const ground = container.querySelector('.hero-ground')
    const tones = [...(ground?.querySelectorAll('rect[fill^="#"]') ?? [])].map((r) => r.getAttribute('fill'))
    expect(tones).toEqual(
      Array.from({ length: 10 }, (_, i) => `#${sandTone({ x: i % 5, y: Math.floor(i / 5) }).toString(16)}`),
    )
    expect(ground?.querySelector('rect[fill="url(#hero-grain)"]')).not.toBeNull()
    const look = { style: DEFAULT_GARDEN_STYLE, seed: HERO_SEED }
    const decor = groundDecor(HERO_SIZE, 100, look)
    expect(decor.length).toBeGreaterThan(0)
    expect(ground?.querySelectorAll('.hero-decor')).toHaveLength(decor.length)
    // The garden comes before the cells, so it lies under the objects.
    expect(container.querySelector('.hero-garden')?.firstElementChild).toBe(ground)
    act(() => {
      gardenStyle().getState().setStyle({ decor: 1 })
    })
    expect(container.querySelectorAll('.hero-decor')).toHaveLength(0)
  })

  it('gives the rock its shape from the garden style, standing on the ground line', () => {
    const { container } = render(<HomeHero />)
    const rock = () => container.querySelector<HTMLElement>('.hero-place:has(.is-rock)')
    const look = (rocks: 1 | 4) => ({ style: { ...DEFAULT_GARDEN_STYLE, rocks }, seed: HERO_SEED })
    act(() => {
      gardenStyle().getState().setStyle({ rocks: 1 })
    })
    expect(rock()?.dataset.sprite).toBe('rock')
    expect(rock()?.style.top).toBe('50%')
    act(() => {
      gardenStyle().getState().setStyle({ rocks: 4 })
    })
    expect(rock()?.dataset.sprite).toBe(rockShape({ x: 2, y: 0 }, look(4)).sprite)
    expect(rock()?.classList.contains('is-mirrored')).toBe(rockShape({ x: 2, y: 0 }, look(4)).mirrored)
  })
})
