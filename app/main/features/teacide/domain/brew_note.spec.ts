import { describe, expect, it } from 'vitest'

import { audit, evidence, finding } from '../../../../renderer/features/teacide/test_fixtures'
import { BREW_NOTE_FOLDER, brewNoteBody, brewNoteTitle } from './brew_note'

describe('the note for BrewQuest', () => {
  it('is titled after the realm and the minute, without the characters a note title refuses', () => {
    expect(brewNoteTitle('Queue [tea] #1', new Date('2026-12-01T10:05:30Z'))).toBe('Tea-cide findings for Queue  tea   1, 2026-12-01 10:05')
    expect(BREW_NOTE_FOLDER).toBe('Tea-cide')
  })

  it('makes each finding one unticked line with what Rohan needs under it', () => {
    const shot = evidence()
    const one = finding({ status: 'approved', kind: 'visual-defect', test: 'Save is primary.', sources: ['app/a.tsx'] })
    const body = brewNoteBody([one], new Map([[shot.id, shot]]))
    const lines = body.split('\n')

    expect(lines[0]).toContain('Rohan approved these finding in Tea-cide.')
    expect(lines).toContain('- [ ] Save button reads as disabled (Notes, note editor toolbar; confirmed visual defect, medium severity, mid priority, easy, 1 points)')
    expect(lines).toContain("    - What's wrong: The Save button is grey on grey.")
    expect(lines).toContain('    - Acceptance: Save uses the primary colour in day and night themes.')
    expect(lines).toContain('    - Targeted test for Tea-DD: Save is primary.')
    expect(lines).toContain('    - Code: app/a.tsx')
    expect(lines).toContain(`    - Tea-cide finding f-test0001, audit ${audit().id}`)
    expect(lines).toContain(`    - ![Notes page](<${shot.path}>)`)
    expect(body.match(/^- \[ \]/gm)).toHaveLength(1)
  })

  it('counts more than one finding in its opening line', () => {
    const body = brewNoteBody([finding(), finding({ id: 'f-test0002', title: 'Second' })], new Map())

    expect(body.startsWith('Rohan approved these 2 findings in Tea-cide.')).toBe(true)
    expect(body.match(/^- \[ \]/gm)).toHaveLength(2)
  })
})
