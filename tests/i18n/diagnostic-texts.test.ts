// German diagnostic texts are complete for real engine diagnostics (ADR-023, diagnostics catalog).
import { describe, expect, it } from 'vitest'
import { validateAutomaton } from '../../src/core/automaton'
import type { Diagnostic } from '../../src/core/diagnostics'
import { formatDiagnostic } from '../../src/i18n'
import { runToCompletion } from '../../src/simulation/headless'
import { automatonCases } from '../golden/fixtures'

function engineDiagnostics(): Diagnostic[] {
  return automatonCases().flatMap((c) => {
    const report = validateAutomaton(c.automaton)
    const runtime =
      c.category === 'run' && c.world !== undefined && c.maxSteps !== undefined
        ? runToCompletion(c.automaton, c.world, c.maxSteps)
        : undefined
    return [
      ...report.errors,
      ...report.warnings,
      ...(runtime?.status === 'error' ? [runtime.diagnostic] : []),
    ]
  })
}

describe('formatDiagnostic', () => {
  it('fills every placeholder for diagnostics produced by the engine', () => {
    const diagnostics = engineDiagnostics()
    expect(diagnostics.length).toBeGreaterThan(15)
    for (const d of diagnostics) {
      const { title, detail } = formatDiagnostic(d)
      expect(title).not.toMatch(/[{}]/)
      expect(detail, `${d.code}: ${detail}`).not.toMatch(/[{}]/)
    }
  })

  it('renders coordinates and step numbers in German', () => {
    const text = formatDiagnostic({
      code: 'BLOCKED_BY_ROCK',
      severity: 'error',
      target: { kind: 'transition', id: 't1' },
      params: {
        x: 3,
        y: 1,
        step: 1200,
        direction: 'east',
        stateId: 'S0',
        transitionId: 't1',
        actionIndex: 0,
      },
    })
    expect(text.title).toBe('Felsen im Weg')
    expect(text.detail).toBe(
      'Schritt 1.200: Der Panda kann nicht vorwärts gehen, auf Feld (3 | 1) liegt ein Felsen. Der ganze Schritt wurde rückgängig gemacht.',
    )
  })

  it('lets the UI replace ids by display names', () => {
    const d: Diagnostic = {
      code: 'START_STATE_UNKNOWN',
      severity: 'error',
      target: { kind: 'automaton' },
      params: { stateId: 'S9' },
    }
    expect(formatDiagnostic(d, { stateId: '„Suchen“' }).detail).toContain('„Suchen“')
    expect(
      formatDiagnostic({
        ...d,
        code: 'NO_MATCHING_TRANSITION',
        params: { step: 2, stateId: 'S0', onBlossom: true },
      }).detail,
    ).toContain('Zustand S0')
  })
})
