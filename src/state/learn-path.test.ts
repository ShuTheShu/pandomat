// What a level of the learning path offers (ADR-045, ADR-049, PD-012): actions one after the other,
// and the help stage of the acceptor level before it.
import { describe, expect, it } from 'vitest'
import { ACTIONS } from '../core/types'
import {
  actionsAvailableAt,
  previousAcceptorStage,
  ruleViewsAvailableAt,
  sensorsAvailableAt,
} from './learn-path'

describe('actionsAvailableAt (ADR-049)', () => {
  it('offers the actions introduced so far, then every action', () => {
    expect(actionsAvailableAt('L10-erste-schritte')).toEqual(['move', 'pickBlossom'])
    expect(actionsAvailableAt('L11-blueten-pflanzen')).toEqual(['move', 'pickBlossom', 'placeBlossom'])
    expect(actionsAvailableAt('L12-um-die-ecke')).toEqual(ACTIONS)
  })

  it('offers every action off the path (own levels, copies)', () => {
    expect(actionsAvailableAt('custom-1')).toEqual(ACTIONS)
    expect(sensorsAvailableAt('custom-1')).toBeUndefined()
  })
})

describe('ruleViewsAvailableAt (PD-073)', () => {
  it('offers the short view of the rules from „Das erste Zeichen“ on, and off the path', () => {
    expect(ruleViewsAvailableAt('L35-irgendwo-eine-bluete')).toBe(false)
    expect(ruleViewsAvailableAt('L34-das-erste-zeichen')).toBe(true)
    expect(ruleViewsAvailableAt('L37-gerade-bluetenzahl')).toBe(true)
    expect(ruleViewsAvailableAt('custom-1')).toBe(true)
  })
})

describe('previousAcceptorStage (PD-012)', () => {
  it('is the help stage of the acceptor level before, none for the first one or off the path', () => {
    // „Ja oder Nein? Von Hand“ comes first but has no rules; „Irgendwo ein Bambus“ is the first acceptor.
    expect(previousAcceptorStage('L35-irgendwo-eine-bluete')).toBeUndefined()
    expect(previousAcceptorStage('L34-das-erste-zeichen')).toBe('explicit')
    expect(previousAcceptorStage('L36-das-letzte-zeichen')).toBe('explicit')
    expect(previousAcceptorStage('L37-gerade-bluetenzahl')).toBe('readsForward')
    expect(previousAcceptorStage('L39-nur-blueten')).toBe('acceptingStates')
    expect(previousAcceptorStage('custom-1')).toBeUndefined()
  })
})
