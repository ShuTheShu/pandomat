// Acceptor table of read-only and locked programs (PD-034, ADR-096): text instead of controls,
// „gesperrt“ and „geändert“.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AcceptorContext } from '../../core/acceptor'
import type { Automaton, EditLocks } from '../../core/types'
import { acceptorView } from '../../state/acceptor-help'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
} from '../../state/program-editor'
import { AcceptorTable } from './AcceptorTable'

const context: AcceptorContext = { alphabet: ['none', 'pink'], stage: 'explicit' }

/** „A“ waits for a blossom, „B“ says Ja; „B“ has no rule for a blossom yet. */
const given: Automaton = {
  kind: 'acceptor',
  startStateId: 's1',
  states: [
    { id: 's1', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
    { id: 's2', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'none' }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    { id: 't3', from: 's2', to: 's2', conditions: { blossomKind: 'none' }, actions: ['move'] },
  ],
}

function storeWith(extra: { readOnly?: boolean; locks?: EditLocks }) {
  const { locks, ...flags } = extra
  return createProgramEditorStore({
    ...initialProgramEditorState(context),
    history: createDocumentHistory({ automaton: given, layout: {} }),
    ...flags,
    ...(extra.readOnly === true
      ? {}
      : { start: { automaton: given, ...(locks === undefined ? {} : { locks }) } }),
  })
}

function Table({ store }: { store: ProgramEditorStoreApi }) {
  const automaton = useProgramEditor(store, currentAutomaton)
  return (
    <AcceptorTable
      store={store}
      automaton={automaton}
      context={context}
      view={acceptorView(context, false)}
      active={{ stateId: 's1', transitionId: undefined }}
    />
  )
}

const card = (container: HTMLElement, stateId: string): HTMLElement => {
  const element = container.querySelector<HTMLElement>(`[data-state-id="${stateId}"]`)
  if (element === null) throw new Error(`no card for ${stateId}`)
  return element
}

describe('acceptor table: read-only and locked programs (PD-034, ADR-096)', () => {
  it('a read-only acceptor is text with a name per cell, without controls or a trap button', () => {
    const { container } = render(<Table store={storeWith({ readOnly: true })} />)
    expect(container.querySelectorAll('input, select, textarea, button')).toHaveLength(0)
    expect(screen.getByText('Bei „Bambus“ in „A“: weiter mit B')).toBeInTheDocument()
    expect(screen.getByText('Am Wortende in „B“: Ende: Ja')).toBeInTheDocument()
    expect(screen.queryByText('gesperrt')).toBeNull()
    expect(screen.queryByText(/Eine Falle/)).toBeNull()
    // The active state stays marked during a run.
    expect(card(container, 's1')).toHaveClass('is-active')
  })

  it('a locked kind is text with „gesperrt“, an allowed kind keeps its control', () => {
    const { container } = render(<Table store={storeWith({ locks: { editable: ['accepting'] } })} />)
    expect(screen.getByLabelText('Am Wortende in „A“')).toHaveValue('no')
    expect(screen.queryByLabelText('Bei „Bambus“ in „A“')).toBeNull()
    expect(screen.getByText('Bei „Bambus“ in „A“: weiter mit B, gesperrt')).toBeInTheDocument()
    // No new states or rules: the open cell stays open and „Fangzustand ergänzen“ is not offered.
    expect(
      within(card(container, 's2')).getByText('Bei „Bambus“ in „B“: – fehlt noch, gesperrt'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fangzustand ergänzen' })).toBeNull()
    expect(screen.queryByRole('button', { name: /löschen/ })).toBeNull()
  })

  it('a locked state says „gesperrt“; another state stays editable and gets „geändert“', () => {
    const store = storeWith({ locks: { lockedStates: ['s1'] } })
    const { container } = render(<Table store={store} />)
    const locked = card(container, 's1')
    expect(within(locked).getByText('gesperrt')).toBeVisible()
    expect(locked.querySelectorAll('select')).toHaveLength(0)
    const free = card(container, 's2')
    expect(within(free).queryByText('geändert')).toBeNull()
    fireEvent.change(within(free).getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's1' } })
    expect(currentAutomaton(store.getState()).transitions).toHaveLength(4)
    expect(within(free).getAllByText('geändert').length).toBeGreaterThan(0)
    expect(within(locked).queryByText('geändert')).toBeNull()
  })
})
