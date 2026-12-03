import { describe, expect, it } from 'vitest'

import type { Finding } from '../../../../shared/teacide'
import { makeTask } from '../../tasks/api/fixtures'
import { findingLineOf } from './brew_note'
import { filedQuestsOf } from './filed_quests'

const finding = (over: Partial<Finding> = {}): Finding => ({
  id: 'f-1',
  auditId: 'a-1',
  title: 'Save looks disabled',
  place: 'Notes editor',
  category: 'visual',
  kind: 'visual-defect',
  severity: 'medium',
  priority: 'high',
  confidence: 'high',
  verification: 'seen',
  wrong: '',
  expected: '',
  matters: '',
  why: '',
  change: '',
  because: '',
  alternatives: [],
  evidence: [],
  steps: [],
  sources: [],
  cause: null,
  difficulty: 'medium',
  points: 2,
  risks: [],
  criteria: [],
  test: null,
  perspectives: [],
  status: 'sent',
  decided: null,
  note: { id: 'n-1', title: 'Tea-cide findings' },
  ...over,
})

const tasks = [
  makeTask({ id: 't-1', title: 'Tea-cide findings', state: 'queued' }),
  makeTask({ id: 't-2', title: 'Make Save look enabled', state: 'current' }),
  makeTask({ id: 't-3', title: 'Something else', state: 'queued', description: 'From the note.\n\n> Tea-cide finding f-2, audit a-1' }),
]

describe('filedQuestsOf', () => {
  it('finds a quest by the finding’s own line, by its title, or by a quote of its id', () => {
    const f1 = finding()
    const f2 = finding({ id: 'f-2', title: 'Tabs change names' })
    const f3 = finding({ id: 'f-3', title: 'Key hint is faint' })
    const notes = [{ id: 'n-1', quests: [{ id: 't-1', item: null }, { id: 't-2', item: findingLineOf(f1) }, { id: 't-3', item: null }, { id: 't-4', item: 'Key hint is faint (somewhere)' }] }]

    expect(filedQuestsOf([f1, f2, f3], notes, tasks)).toEqual({
      'f-1': [{ id: 't-2', title: 'Make Save look enabled', state: 'current' }],
      'f-2': [{ id: 't-3', title: 'Something else', state: 'queued' }],
    })
  })

  it('names nothing for a finding not sent, a note that is gone, or a parent quest', () => {
    const notes = [{ id: 'n-1', quests: [{ id: 't-1', item: null }] }]

    expect(filedQuestsOf([finding({ status: 'approved', note: null }), finding({ note: { id: 'n-gone', title: 'x' } }), finding()], notes, tasks)).toEqual({})
  })
})
