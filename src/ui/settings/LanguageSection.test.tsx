import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { languageChoice, storeLanguageChoice } from '../../state/language'
import { LanguageSection } from './LanguageSection'

describe('„Sprache · Language“ (PD-066)', () => {
  afterEach(() => {
    storeLanguageChoice('auto')
  })

  it('offers the browser language, German and English, each language named in itself', () => {
    render(<LanguageSection reload={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Sprache · Language' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Wie der Browser' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Deutsch' })).toHaveAttribute('lang', 'de')
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('lang', 'en')
    expect(screen.getByText('Gerade aktiv: Deutsch')).toBeInTheDocument()
  })

  it('stores the choice and reloads, but not when the active choice is pressed again', () => {
    const reload = vi.fn()
    render(<LanguageSection reload={reload} />)
    fireEvent.click(screen.getByRole('button', { name: 'Wie der Browser' }))
    expect(reload).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(languageChoice()).toBe('en')
    expect(reload).toHaveBeenCalledOnce()
  })
})
