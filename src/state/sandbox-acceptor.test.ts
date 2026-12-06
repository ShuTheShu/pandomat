// Sandbox acceptors (PD-012, concept §3.5): the project stores alphabet, level rule and word instead
// of a world; the level rule can change at any time and keeps the automaton; "Fangzustand ergänzen"
// closes all open cases.
import { describe, expect, it } from 'vitest'
import { isJump } from '../core/automaton'
import { nfaVerdict } from '../core/nfa'
import { createLevelLibrary } from './level-library'
import { currentAutomaton, currentProgram, programReport } from './program-editor'
import { createProgressStore } from './progress'
import { createProjectLibrary, isSandboxProject } from './projects'
import { createWorkspace } from './workspace'

function setup() {
  const progress = createProgressStore(() => '2026-11-26T10:00:00.000Z')
  const library = createLevelLibrary({ progress, newId: () => 'custom-1' })
  const projects = createProjectLibrary()
  const workspace = createWorkspace({ library, progress, projects })
  return { projects, workspace }
}

describe('sandbox acceptors', () => {
  it('starts an acceptor project that saves its word instead of a world', () => {
    const { projects, workspace } = setup()
    const id = workspace.newSandboxProject('acceptor')
    const { sandbox } = workspace.sandbox.getState()
    expect(sandbox.bed).toBeDefined()
    expect(currentAutomaton(sandbox.program.getState()).kind).toBe('acceptor')
    sandbox.bed?.getState().setWord(['pink'])
    const stored = projects.getState().projects[id]
    expect(stored?.world).toBeUndefined()
    expect(stored?.acceptor).toEqual({ alphabet: ['none', 'pink'], stage: 'explicit', word: ['pink'] })
    expect(isSandboxProject(stored)).toBe(true)
    // Reopening keeps the kind and the word.
    workspace.openSandboxProject(id)
    expect(workspace.sandbox.getState().sandbox.bed?.getState().word).toEqual(['pink'])
  })

  it('changes the level rule without touching the automaton and runs with the new rules', () => {
    const { workspace } = setup()
    workspace.newSandboxProject('acceptor')
    const { program, simulation, bed } = workspace.sandbox.getState().sandbox
    const p = () => program.getState()
    p().setSymbolTarget('s1', 'pink', 's1')
    p().setAccepting('s1', true)
    expect(programReport(p()).warnings.map((d) => d.code)).toEqual(['ACCEPTOR_INCOMPLETE'])
    const before = currentAutomaton(p())
    bed?.getState().setTrap('optional')
    expect(currentAutomaton(p())).toBe(before)
    expect(programReport(p()).warnings).toEqual([])
    bed?.getState().setWord(['pink', 'none'])
    simulation.getState().stepForward()
    simulation.getState().stepForward()
    expect(simulation.getState().run?.snapshot).toMatchObject({ verdict: 'reject', haltReason: 'noRule' })
    // Back to „Mit Falle“: the trap state closes every open case.
    bed?.getState().setTrap('required')
    p().addTrapState()
    expect(programReport(p()).warnings).toEqual([])
    expect(currentAutomaton(p()).states.map((s) => s.name)).toEqual(['Zustand 1', 'Falle'])
  })

  it('several next states and jumps are saved with the project and reach the program (PD-079)', () => {
    const { projects, workspace } = setup()
    const id = workspace.newSandboxProject('acceptor')
    const { program, bed } = workspace.sandbox.getState().sandbox
    bed?.getState().setNondeterminism('jumps')
    expect(program.getState().acceptor).toEqual({
      alphabet: ['none', 'pink'],
      trap: 'optional',
      nondeterminism: 'jumps',
    })
    // Two rules for Bambus and a jump are no error now.
    const p = () => program.getState()
    p().addAcceptorRule('s1', 'pink', 's1')
    p().addAcceptorRuleToNewState('s1', 'pink')
    p().addAcceptorRule('s2', 'jump', 's1')
    expect(programReport(p()).errors).toEqual([])
    expect(projects.getState().projects[id]?.acceptor).toMatchObject({
      stage: 'classic',
      nondeterminism: 'jumps',
    })
    workspace.openSandboxProject(id)
    expect(workspace.sandbox.getState().sandbox.bed?.getState().nondeterminism).toBe('jumps')
    // Back to one next state per symbol: the jump is an error again, and the field is gone.
    workspace.sandbox.getState().sandbox.bed?.getState().setNondeterminism(undefined)
    const again = workspace.sandbox.getState().sandbox.program.getState()
    expect(programReport(again).errors.map((d) => d.code)).toEqual(
      expect.arrayContaining(['OVERLAPPING_TRANSITIONS', 'JUMP_NOT_ALLOWED']),
    )
    expect(projects.getState().projects[id]?.acceptor).not.toHaveProperty('nondeterminism')
  })
})

describe('sandbox patterns (PD-081, concept §4.4)', () => {
  it('starts a pattern project that saves the pattern and its bed, with several next states', () => {
    const { projects, workspace } = setup()
    const id = workspace.newSandboxProject('pattern')
    const { program, bed } = workspace.sandbox.getState().sandbox
    expect(bed?.getState()).toMatchObject({ word: ['pink', 'none'], nondeterminism: 'nextStates' })
    expect(currentProgram(program.getState()).pattern).toBe('')
    program.getState().setPattern('(BL)*')
    const stored = projects.getState().projects[id]
    expect(stored?.pattern).toBe('(BL)*')
    expect(stored?.acceptor).toMatchObject({ stage: 'classic', nondeterminism: 'nextStates' })
    expect(isSandboxProject(stored)).toBe(true)
    workspace.openSandboxProject(id)
    const reopened = workspace.sandbox.getState().sandbox
    expect(currentProgram(reopened.program.getState()).pattern).toBe('(BL)*')
    expect(nfaVerdict(currentAutomaton(reopened.program.getState()), ['pink', 'none'])).toBe('accept')
  })

  it('an unfinished pattern does not run; a finished one lights its run', () => {
    const { workspace } = setup()
    workspace.newSandboxProject('pattern')
    const { program, simulation } = workspace.sandbox.getState().sandbox
    program.getState().setPattern('B|')
    simulation.getState().stepForward()
    expect(simulation.getState().run).toBeUndefined()
    expect(simulation.getState().startErrors.map((d) => d.code)).toEqual(['PATTERN_INCOMPLETE'])
    program.getState().setPattern('BL')
    simulation.getState().stepForward()
    expect(simulation.getState().run?.snapshot.stateIds).toEqual(['tile-0'])
  })

  it('a golden letter parses once the bed has golden bamboo', () => {
    const { workspace } = setup()
    workspace.newSandboxProject('pattern')
    const { program, bed } = workspace.sandbox.getState().sandbox
    program.getState().setPattern('W*')
    expect(currentAutomaton(program.getState()).states).toHaveLength(1)
    bed?.getState().setAlphabet(['pink', 'white'])
    expect(nfaVerdict(currentAutomaton(program.getState()), ['white', 'white'])).toBe('accept')
  })

  it('„Automat bauen“ opens the block automaton as a new acceptor project with jumps', () => {
    const { projects, workspace } = setup()
    const patternId = workspace.newSandboxProject('pattern')
    expect(workspace.automatonFromPattern()).toBeUndefined()
    const { program, bed } = workspace.sandbox.getState().sandbox
    program.getState().setPattern('(B|L)*LB')
    bed?.getState().setWord(['none', 'pink'])
    const id = workspace.automatonFromPattern()
    expect(id).toBeDefined()
    expect(id).not.toBe(patternId)
    const built = workspace.sandbox.getState().sandbox
    expect(workspace.sandbox.getState().projectId).toBe(id)
    expect(currentProgram(built.program.getState()).pattern).toBeUndefined()
    expect(built.bed?.getState()).toMatchObject({ word: ['none', 'pink'], nondeterminism: 'jumps' })
    const automaton = currentAutomaton(built.program.getState())
    expect(automaton.transitions.some(isJump)).toBe(true)
    expect(nfaVerdict(automaton, ['pink', 'none', 'pink'])).toBe('accept')
    expect(nfaVerdict(automaton, ['pink'])).toBe('reject')
    expect(programReport(built.program.getState()).errors).toEqual([])
    expect(projects.getState().projects[id ?? '']?.title).toBe('Automat aus Muster (B|L)*LB')
    // The pattern project stays as it was.
    expect(projects.getState().projects[patternId]?.pattern).toBe('(B|L)*LB')
  })

  it('„Automat bauen“ does nothing outside a pattern project', () => {
    const { workspace } = setup()
    workspace.newSandboxProject('acceptor')
    expect(workspace.automatonFromPattern()).toBeUndefined()
    workspace.newSandboxProject('mealy')
    expect(workspace.automatonFromPattern()).toBeUndefined()
  })
})
