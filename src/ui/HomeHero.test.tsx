import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { t } from '../i18n'
import { outfit } from '../state/hooks'
import { HERO_GARDEN, HomeHero } from './HomeHero'

describe('start page hero (PD-044)', () => {
  afterEach(() => {
    act(() => {
      outfit().getState().setOutfit('classic')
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
    expect(garden?.children).toHaveLength(HERO_GARDEN.length)
    expect(garden?.querySelectorAll('img')).toHaveLength(HERO_GARDEN.filter((x) => x !== undefined).length)
    const panda = () => container.querySelector<HTMLImageElement>('.hero-thing.is-panda')
    expect(panda()?.getAttribute('src')).toMatch(/panda-south-happy/)
    act(() => {
      outfit().getState().setOutfit('ninja')
    })
    expect(panda()?.getAttribute('src')).toMatch(/panda-ninja-south-happy/)
  })
})
