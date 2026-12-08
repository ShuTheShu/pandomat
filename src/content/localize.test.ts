import { describe, expect, it } from 'vitest'
import { checkOverlay, contentTexts, localizeContent, sourceHash } from './localize'

const sample = {
  levels: [
    {
      id: 'L1',
      metadata: { title: 'Erste Schritte', difficulty: 1, author: 'Pandomat', tags: ['grundlagen'] },
      hints: ['Geh vorwärts.', 'Dann ernte.'],
      start: {
        automaton: { states: [{ id: 's1', name: 'Los' }], transitions: [{ from: 's1', to: 'STOP' }] },
      },
    },
  ],
  figure: { kind: 'renameState', from: 'Zustand 1', to: 'Drehen' },
}

describe('content translations (ADR-128)', () => {
  it('finds every display text by a stable path and never ids, tags or state references', () => {
    expect([...contentTexts(sample)]).toEqual([
      ['levels/L1/metadata/title', 'Erste Schritte'],
      ['levels/L1/hints/0', 'Geh vorwärts.'],
      ['levels/L1/hints/1', 'Dann ernte.'],
      ['levels/L1/start/automaton/states/s1/name', 'Los'],
      ['figure/from', 'Zustand 1'],
      ['figure/to', 'Drehen'],
    ])
  })

  it('treats the example of a chapter recap as text, but no other example (PD-090)', () => {
    const chapters = [{ id: 'c', recap: { text: 'Du kannst es.', example: 'A → B' }, example: 'x' }]
    expect([...contentTexts({ chapters })]).toEqual([
      ['chapters/c/recap/text', 'Du kannst es.'],
      ['chapters/c/recap/example', 'A → B'],
    ])
  })

  it('treats every value of the retell map as text', () => {
    expect([...contentTexts({ retell: { L1: 'Lauf los.' } })]).toEqual([['retell/L1', 'Lauf los.']])
  })

  it('refuses two texts on one path', () => {
    expect(() =>
      contentTexts({
        items: [
          { id: 'a', title: 'x' },
          { id: 'a', title: 'y' },
        ],
      }),
    ).toThrow('Duplicate content path: items/a/title')
  })

  it('replaces translated texts in a copy and keeps the rest, the source unchanged', () => {
    const overlay = {
      'levels/L1/metadata/title': { text: 'First steps', source: sourceHash('Erste Schritte') },
      'figure/to': { text: 'Turn', source: sourceHash('Drehen') },
    }
    const english = localizeContent(sample, overlay)
    expect(english.levels[0]?.metadata.title).toBe('First steps')
    expect(english.levels[0]?.hints).toEqual(['Geh vorwärts.', 'Dann ernte.'])
    expect(english.levels[0]?.start.automaton.transitions[0]?.to).toBe('STOP')
    expect(english.figure).toEqual({ kind: 'renameState', from: 'Zustand 1', to: 'Turn' })
    expect(sample.levels[0]?.metadata.title).toBe('Erste Schritte')
    expect(localizeContent(sample, undefined)).toBe(sample)
  })

  it('reports missing, stale and left-over translations', () => {
    const overlay = {
      'levels/L1/metadata/title': { text: 'First steps', source: sourceHash('Erste Schritte') },
      'levels/L1/hints/0': { text: 'Go forward.', source: sourceHash('Geh vorwärts!') },
      'levels/L9/metadata/title': { text: 'Gone', source: '00000000' },
    }
    const report = checkOverlay(sample, overlay)
    expect(report.stale).toEqual(['levels/L1/hints/0'])
    expect(report.extra).toEqual(['levels/L9/metadata/title'])
    expect(report.missing).toEqual([
      'levels/L1/hints/1',
      'levels/L1/start/automaton/states/s1/name',
      'figure/from',
      'figure/to',
    ])
  })

  it('hashes the German source as 8 hex digits, stable and sensitive to every change', () => {
    expect(sourceHash('Erste Schritte')).toMatch(/^[0-9a-f]{8}$/)
    expect(sourceHash('Erste Schritte')).toBe(sourceHash('Erste Schritte'))
    expect(sourceHash('Erste Schritte')).not.toBe(sourceHash('Erste Schritte.'))
  })
})
