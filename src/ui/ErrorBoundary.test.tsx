import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary, ErrorScreen } from './ErrorBoundary'

function Broken({ fail }: { readonly fail: boolean }) {
  if (fail) throw new Error('kaputt')
  return <p>heile Seite</p>
}

describe('ErrorBoundary (coding guidelines §4)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows a rescue screen instead of a blank page and recovers on another page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { rerender } = render(
      <ErrorBoundary resetKey="#/learn">
        <Broken fail />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Hoppla, hier ist etwas schiefgegangen')
    expect(screen.getByRole('link', { name: 'Zur Startseite' })).toHaveAttribute('href', '#/')
    expect(screen.getByRole('button', { name: /Backup exportieren/ })).toBeInTheDocument()
    expect(screen.getByText('kaputt')).toBeInTheDocument()
    expect(console.error).toHaveBeenCalled()

    rerender(
      <ErrorBoundary resetKey="#/">
        <Broken fail={false} />
      </ErrorBoundary>,
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('heile Seite')).toBeInTheDocument()
  })

  it('offers only reloading when the app could not start', () => {
    render(<ErrorScreen error={new Error('IndexedDB kaputt')} canExport={false} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Panda Garden konnte nicht starten')
    expect(screen.getByRole('button', { name: /Seite neu laden/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Backup exportieren/ })).toBeNull()
  })
})
