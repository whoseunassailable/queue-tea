import { describe, expect, it } from 'vitest'

import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { rowsOf } from '../../../../../tests/unit/teach/comparison'
import { EXPERIMENT, must, REALM, row } from '../../../../../tests/unit/teach/fixtures'
import { comparisonsIn } from './academy_file'
import { evidenceOf, real, recordsOf, textOf } from './academy_file_fixtures'

const problem = (text: string, realm = REALM) => {
  const read = comparisonsIn(text, realm)

  return read.ok ? `read ${read.value.length}` : read.problem
}

describe('an Academy file', () => {
  it('reads back a real comparison with everything it stands on', () => {
    const parts = real()
    expect(comparisonsIn(textOf(recordsOf(parts)), REALM)).toEqual({ ok: true, value: [{ ...parts, evidence: [parts.evidence] }] })
  })

  it('leaves out practice runs, unfinished ones and records nothing needs', () => {
    const parts = real()
    const others = [
      must(seal<'experiment'>({ ...EXPERIMENT, id: 'run-1', provenance: 'synthetic', state: 'finished' })),
      must(seal<'experiment'>({ ...EXPERIMENT, id: 'run-2', provenance: 'observed', state: 'interrupted' })),
      evidenceOf('Something else.'),
    ]
    const read = comparisonsIn(textOf([...others, ...recordsOf(parts)]), REALM)
    expect(read).toMatchObject({ ok: true, value: [{ experiment: { id: parts.experiment.id }, evidence: [{ id: parts.evidence.id }] }] })
    expect(problem(textOf(others))).toBe('none')
  })

  it.each([['', 'not-academy'], ['nope', 'not-academy'], ['[]', 'not-academy'], ['null', 'not-academy'], ['{"format":"other","version":1,"records":[]}', 'not-academy'], [`{"format":"queue-tea-academy","version":2,"realm":"${REALM}","records":[]}`, 'not-academy'], [`{"format":"queue-tea-academy","version":1,"realm":"${REALM}"}`, 'not-academy'], [textOf([]), 'none']])('refuses %s', (text, said) => expect(problem(text)).toBe(said))

  it('refuses another realm\'s file, whichever part names it', () => {
    const text = textOf(recordsOf(real()))
    expect(problem(text, 'other-abc123')).toBe('other-realm')
    // Its first line relabelled, the records still name the realm they came from.
    expect(problem(textOf(recordsOf(real()), 'other-abc123'), 'other-abc123')).toBe('damaged')
  })

  it('refuses a file in which any part is missing or was changed', () => {
    const records = recordsOf(real())
    for (const gone of records) expect(problem(textOf(records.filter(r => r !== gone))), `without its ${gone.kind}`).toBe(gone.kind === 'experiment' ? 'none' : 'damaged')
    const text = textOf(records)
    for (const [from, to] of [['"improved":20', '"improved":21'], ['"inconclusive"', '"qualified"'], ['"minGain":0.1', '"minGain":0'], ['twelve legs', 'eight legs'], ['"pass":false', '"pass":true']] as const) {
      expect(text).toContain(from)
      expect(problem(text.replace(from, to)), from).toBe('damaged')
    }
  })

  it('refuses a receipt that claims more than its rows or its evaluator can show, though every hash is right', () => {
    expect(problem(textOf(recordsOf(real({ receipt: { outcome: 'qualified', reason: null } }))))).toBe('damaged')
    const lost = [...rowsOf(), row('other-2', true, false, { family: 'stale-list' })]
    expect(problem(textOf(recordsOf(real({ scores: { rows: lost } }))))).toBe('damaged')
    expect(problem(textOf(recordsOf(real({ experiment: { budget: { ...EXPERIMENT.budget, calls: 4 } } }))))).toBe('damaged')
  })

  it('refuses evidence whose id isn\'t its own text\'s', () => {
    const { id: _, hash: __, ...words } = evidenceOf()
    expect(problem(textOf(recordsOf(real({}, must(seal<'evidence'>({ ...words, id: 'evidence-1' }))))))).toBe('damaged')
  })

  it('refuses a file that holds what looks like a key, in the evidence or the lesson', () => {
    const secret = `password = ${'hunter2'.repeat(2)}`
    expect(problem(textOf(recordsOf(real({}, evidenceOf(secret)))))).toBe('secret')
    for (const field of ['trigger', 'text', 'counterexample', 'reviewWhen'] as const) expect(problem(textOf(recordsOf(real({ lesson: { [field]: secret } })))), field).toBe('secret')
  })
})
