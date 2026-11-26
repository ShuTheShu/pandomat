// One help (ADR-047): which questions "Hilfe" offers in which situation.
import { describe, expect, it } from 'vitest'
import { helpTopics, situational, stuckHelp } from './help'

const calm = { hints: 3, guide: false, failed: false, error: false }

describe('help topics', () => {
  it('offers the task in other words, hints and the way out when stuck', () => {
    expect(helpTopics(calm)).toEqual(['task', 'hint', 'stuck'])
  })

  it('puts "Warum klappt es nicht?" first after a failed test', () => {
    expect(helpTopics({ ...calm, failed: true })).toEqual(['why', 'task', 'hint', 'stuck'])
  })

  it('explains an error instead of the failure when the program or its run has one', () => {
    expect(helpTopics({ ...calm, failed: true, error: true })).toEqual(['error', 'task', 'hint', 'stuck'])
  })

  it('leaves out hints and the way out when the level has neither hints nor a guide', () => {
    expect(helpTopics({ ...calm, hints: 0 })).toEqual(['task'])
    expect(helpTopics({ ...calm, hints: 0, guide: true })).toEqual(['task', 'stuck'])
  })

  it('marks only the topics about the situation', () => {
    expect(['why', 'error'].every((x) => situational(x as 'why'))).toBe(true)
    expect(situational('task') || situational('hint') || situational('stuck')).toBe(false)
  })
})

describe('"Ich komme gar nicht weiter"', () => {
  it('shows the next step of the guide, otherwise the most concrete hint', () => {
    expect(stuckHelp({ guide: true, hints: 2 })).toBe('guide')
    expect(stuckHelp({ guide: false, hints: 2 })).toBe('lastHint')
    expect(stuckHelp({ guide: false, hints: 0 })).toBeUndefined()
  })
})
