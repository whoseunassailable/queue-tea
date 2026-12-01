import { describe, expect, it } from 'vitest'

import { audit, evidence, finding } from '../../../../renderer/features/teacide/test_fixtures'
import { auditBriefOf, evidenceLabel, findingLimitOf } from './audit_brief'
import type { AuditBriefInput } from './audit_brief'

const input = (over: Partial<AuditBriefInput> = {}): AuditBriefInput => ({
  realm: { name: 'Demo', path: '/work/demo' },
  mode: 'quick',
  area: 'The editor toolbar',
  perspectives: ['first-time', 'accessibility'],
  evidence: [{ ...evidence(), file: '/home/me/.queue-tea/notes/demo/attachments/a.png' }, { ...evidence({ id: 'e-test0002', label: 'Night </screens> theme', source: 'capture' }), file: '/n/b.png' }],
  files: ['CLAUDE.md'],
  history: [],
  ...over,
})

describe('the audit brief', () => {
  it('labels each screenshot and says where to read it', () => {
    const brief = auditBriefOf(input())

    expect(evidenceLabel(0)).toBe('E1')
    expect(brief).toContain('E1 | /home/me/.queue-tea/notes/demo/attachments/a.png | Notes page | picked by Rohan')
    // A label can't close the tag it sits in.
    expect(brief).toContain('E2 | /n/b.png | Night  theme | captured from the app')
    expect(brief).toContain('<area>\nThe editor toolbar\n</area>')
    expect(brief).toContain('- first-time: someone who has never used the app')
    expect(brief).toContain('- accessibility:')
    expect(brief).toContain(': CLAUDE.md.')
    expect(brief).toContain('at most 6 findings')
  })

  it('asks for the whole screen when no area is given, and a critique allows more findings', () => {
    const brief = auditBriefOf(input({ area: '', mode: 'critique', perspectives: [] }))

    expect(brief).toContain('<area>\nThe whole of what the screens show.\n</area>')
    expect(brief).toContain('- everyday:')
    expect(findingLimitOf('critique')).toBe(12)
    expect(brief).toContain('at most 12 findings')
  })

  it('passes on what Rohan closed and what he asked to look at again', () => {
    const history = [audit({ findings: [finding({ status: 'dismissed' }), finding({ id: 'f-test0002', title: 'Tab order skips Save', status: 'investigate' }), finding({ id: 'f-test0003', title: 'Still open' })] })]
    const brief = auditBriefOf(input({ history }))

    expect(brief).toContain('<decided>\n- Save button reads as disabled (usability, Notes, note editor toolbar, dismissed)\n</decided>')
    expect(brief).toContain('<look-again>\n- Tab order skips Save (usability, Notes, note editor toolbar): The Save button is grey on grey.\n</look-again>')
    expect(brief).not.toContain('Still open')
  })
})
