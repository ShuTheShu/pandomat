// What a level of the learning path offers (ADR-045, ADR-049, PD-012): actions one after the other,
// the level rule of the acceptor level before it and the views of acceptor rules (PD-076).
import { describe, expect, it } from 'vitest'
import { BUILTIN_LEVELS } from '../content/levels'
import { trapOfStage } from '../core/acceptor'
import { ACTIONS } from '../core/types'
import {
  actionsAvailableAt,
  chapterRecapAt,
  newViewAt,
  previousAcceptorTrap,
  ruleViewsAt,
  sensorsAvailableAt,
} from './learn-path'
import { hasAcceptorNews } from './lessons'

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

describe('ruleViewsAt (PD-076)', () => {
  it('introduces the views one by one on the path and offers all three off the path', () => {
    expect(ruleViewsAt('L35-irgendwo-eine-bluete')).toEqual(['sensors'])
    expect(ruleViewsAt('L34-das-erste-zeichen')).toEqual(['sensors', 'symbols'])
    expect(ruleViewsAt('L36-das-letzte-zeichen')).toEqual(['sensors', 'symbols', 'short'])
    expect(ruleViewsAt('L45-keine-gleichen-nachbarn')).toEqual(['sensors', 'symbols', 'short'])
    expect(ruleViewsAt('custom-1')).toEqual(['sensors', 'symbols', 'short'])
  })

  it('names the view a level introduces', () => {
    expect(newViewAt('L35-irgendwo-eine-bluete')).toBeUndefined()
    expect(newViewAt('L34-das-erste-zeichen')).toBe('symbols')
    expect(newViewAt('L36-das-letzte-zeichen')).toBe('short')
    expect(newViewAt('custom-1')).toBeUndefined()
  })
})

describe('previousAcceptorTrap (PD-076)', () => {
  it('is the level rule of the acceptor level before, none for the first one or off the path', () => {
    // „Ja oder Nein? Von Hand“ comes first but has no rules; „Irgendwo ein Bambus“ is the first acceptor.
    expect(previousAcceptorTrap('L35-irgendwo-eine-bluete')).toBeUndefined()
    expect(previousAcceptorTrap('L34-das-erste-zeichen')).toBe('required')
    expect(previousAcceptorTrap('L39-nur-blueten')).toBe('required')
    expect(previousAcceptorTrap('L40-genau-zwei-blueten')).toBe('optional')
    expect(previousAcceptorTrap('custom-1')).toBeUndefined()
  })

  it('skips state tables: their guessing automaton needs „Ohne Falle“, but no rule is built (PD-094)', () => {
    // L113 fills in the table between two conversions built „Mit Falle“.
    expect(
      trapOfStage(BUILTIN_LEVELS.find((l) => l.id === 'L113-erst-die-tabelle')?.acceptor?.stage ?? 'classic'),
    ).toBe('optional')
    expect(previousAcceptorTrap('L75-selbst-umwandeln')).toBe('required')
    expect(previousAcceptorTrap('L76-die-leere-menge')).toBe('required')
    expect(hasAcceptorNews('L113-erst-die-tabelle')).toBe(false)
    expect(hasAcceptorNews('L75-selbst-umwandeln')).toBe(false)
  })
})

describe('chapterRecapAt (PD-090)', () => {
  it('belongs to the last main level of a chapter with a recap', () => {
    // „Mehrere Läufe“ ends with the optional L68; its last main level is L102.
    expect(chapterRecapAt('L102-die-zustandstabelle')?.chapter.id).toBe('mehrere-laeufe')
    expect(chapterRecapAt('L102-die-zustandstabelle')?.recap.text).toMatch(/mindestens ein Lauf/)
    expect(chapterRecapAt('L68-wie-viele-laeufe')).toBeUndefined()
    expect(chapterRecapAt('L67-in-welchen-zustaenden')).toBeUndefined()
  })

  it('every chapter of path 3 has one, written in short sentences', () => {
    for (const id of [
      'L104-die-tabelle-eines-automaten',
      'L102-die-zustandstabelle',
      'L71-endet-mit-luecke-bambus',
      'L76-die-leere-menge',
      'L80-erst-das-eine-dann-das-andere',
      'L112-spruenge-in-der-tabelle',
    ]) {
      const recap = chapterRecapAt(id)?.recap
      expect(recap, id).toBeDefined()
      for (const sentence of `${recap?.text ?? ''} ${recap?.example ?? ''}`.split(/(?<=[.?!])\s+/))
        expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(20)
    }
  })
})
