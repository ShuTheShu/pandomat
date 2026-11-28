// Quiet chrome (PD-059): the phone menu and the level's „Mehr“ menu are disclosures that
// open on click and close on Escape (focus back on the button), a press outside or a chosen link.
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LevelMoreMenu } from './learn/LevelMoreMenu'
import { MainNav } from './MainNav'

const ITEMS = [
  { area: 'home', route: { area: 'home' }, label: 'navigation.home' },
  { area: 'learn', route: { area: 'learn' }, label: 'navigation.learn' },
] as const

describe('MainNav', () => {
  it('toggles the link panel with „Menü“ and closes it on Escape and on a chosen link', async () => {
    const user = userEvent.setup()
    render(<MainNav items={ITEMS} current="home" pageKey="home" />)
    const toggle = screen.getByRole('button', { name: 'Menü' })
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'main-nav-list')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(nav).toHaveClass('is-open')
    await user.keyboard('{Escape}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
    await user.click(toggle)
    await user.click(screen.getByRole('link', { name: 'Lernen' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('LevelMoreMenu', () => {
  it('hides origin and copy of a built-in level until „Mehr“ is opened', async () => {
    const user = userEvent.setup()
    render(<LevelMoreMenu levelId="L01" builtIn />)
    const toggle = screen.getByRole('button', { name: 'Mehr' })
    expect(screen.queryByRole('button', { name: 'Als eigenes Level kopieren' })).toBeNull()
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Eingebautes Level (schreibgeschützt)')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Als eigenes Level kopieren' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveFocus()
    await user.click(toggle)
    fireEvent.pointerDown(document.body)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('offers „Level bearbeiten“ for a custom level', async () => {
    const user = userEvent.setup()
    render(<LevelMoreMenu levelId="my-level" builtIn={false} />)
    await user.click(screen.getByRole('button', { name: 'Mehr' }))
    expect(screen.getByText('Eigenes Level')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Level bearbeiten' })).toHaveAttribute(
      'href',
      '#/create/my-level',
    )
  })
})
