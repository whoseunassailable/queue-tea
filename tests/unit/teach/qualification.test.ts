import { expect, test } from 'claude-code/testing'

import { QUALIFIED_DAYS } from '../../../hooks/features/teach/domain/constants/qualification'
import type { ModelPin } from '../../../hooks/features/teach/domain/entities/records'
import { forFamily, isProtected } from '../../../hooks/features/teach/domain/services/qualification'
import { activationUseCases, qualificationOf as shipped } from '../../../hooks/features/teach/domain/usecases/activation'
import { changeLesson } from '../../../hooks/features/teach/domain/usecases/lesson_library'
import { type Change, comparison, idsOf, openReview } from './comparison'
import { BASELINE, LESSON, must, OTHER_REALM, REALM, SEALED_EVIDENCE } from './fixtures'
import { memoryEvidence, memoryRegistry, memoryStore } from './harness'

const ROLE = BASELINE.role
const DAY = 86_400_000
const RAN = Date.parse('2026-12-16T09:30:00Z')
const { approve, rollBack, qualificationOf } = activationUseCases(openReview)
const unknown = (why: string, blockers: string[] = []) => ({ version: 2, realm: REALM, role: ROLE, state: 'unknown', why, blockers })

const approved = async (change: Change = {}) => {
  const store = memoryStore()
  const evidence = memoryEvidence()
  let now = RAN + DAY
  const d = { store, evidence, registry: memoryRegistry(store), now: () => now }
  must(await evidence.add(SEALED_EVIDENCE))
  const parts = comparison(change)
  for (const record of [parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) must(await store.put(record, null))
  const on = must(await approve(d, REALM, { ids: idsOf(parts), seen: { receipt: parts.receipt.hash, scores: parts.scores.hash, head: null } }))
  const installed: ModelPin[] = [{ name: 'another', digest: 'x', runtime: 'local', quantization: 'Q8' }, { ...parts.candidate.model }]
  const ask = async (models: ModelPin[] | null = installed, use = d) => must(await qualificationOf(use, REALM, ROLE, models))

  return { d, parts, on, installed, ask, at: (ms: number) => { now = ms } }
}

test('a qualified role names its receipt, its model, what it was tried on and when it runs out, and cannot be changed', async () => {
  const { parts, on, ask } = await approved()
  const said = await ask()
  expect(said).toEqual({
    version: 2, realm: REALM, role: ROLE, state: 'qualified', profile: parts.candidate.hash, model: parts.candidate.model, families: ['late-reply'],
    evaluator: parts.experiment.evaluator, receipt: parts.receipt.hash, approval: on.hash, approved: on.created, gain: 1, interval: [1, 1], templates: 20,
    until: new Date(RAN + QUALIFIED_DAYS * DAY).toISOString(),
  })
  if (said.state !== 'qualified') throw new Error('not qualified')
  for (const part of [said, said.model, said.families, said.evaluator, said.interval]) expect(Object.isFrozen(part)).toBe(true)
  // Codes, hashes and numbers: no lesson, no task and nothing that says who should do the work.
  expect(JSON.stringify(said)).not.toContain(LESSON.text)
})

test('it holds for the families it was tried on and is unknown for every other', async () => {
  const said = await (await approved()).ask()
  expect(forFamily(said, 'late-reply')).toBe(said)
  // Held, but only as a guard: the comparison never showed a gain there.
  for (const family of ['guarded', 'stale-list', 'never-heard-of', '']) expect(forFamily(said, family)).toEqual(unknown('other-family'))
})

test('nothing approved, another realm and another role are unknown', async () => {
  const { d, installed } = await approved()
  expect(must(await qualificationOf(d, REALM, 'review', installed))).toEqual({ ...unknown('never-approved'), role: 'review' })
  expect(must(await qualificationOf(d, OTHER_REALM, ROLE, installed))).toEqual({ ...unknown('never-approved'), realm: OTHER_REALM })
  expect(forFamily(must(await qualificationOf(d, REALM, 'review', installed)), 'late-reply')).toEqual({ ...unknown('never-approved'), role: 'review' })
})

test('a rollback ends it', async () => {
  const { d, on, ask } = await approved()
  must(await rollBack(d, REALM, { role: ROLE, head: on.hash }))
  expect(await ask()).toEqual(unknown('rolled-back'))
})

test('it is unknown when the model is another, is gone, or could not be checked', async () => {
  const { installed, ask } = await approved()
  const other = (change: Partial<ModelPin>) => installed.map(pin => (pin.name === 'another' ? pin : { ...pin, ...change }))
  for (const change of [{ digest: 'sha256:ffff' }, { digest: null }, { runtime: 'ollama:9' }, { quantization: 'Q8' }]) expect(await ask(other(change))).toEqual(unknown('model-changed'))
  expect(await ask([installed[0]!])).toEqual(unknown('model-missing'))
  expect(await ask([])).toEqual(unknown('model-missing'))
  expect(await ask(null)).toEqual(unknown('model-not-checked'))
})

test(`it runs out ${QUALIFIED_DAYS} days after the comparison ran, whenever it was approved`, async () => {
  const { at, ask } = await approved()
  at(RAN + QUALIFIED_DAYS * DAY)
  expect((await ask()).state).toBe('qualified')
  at(RAN + QUALIFIED_DAYS * DAY + 1)
  expect(await ask()).toEqual(unknown('too-old'))
  // A result from the future has a date nobody can trust.
  at(RAN - 2 * DAY)
  expect(await ask()).toEqual(unknown('bad-date'))
})

test('a receipt dated later than its run does not make it last longer', async () => {
  const { at, ask } = await approved({ receipt: { created: '2027-06-01T00:00:00Z' } })
  at(RAN + QUALIFIED_DAYS * DAY + 1)
  expect(await ask()).toEqual(unknown('too-old'))
})

test('it is unknown once its lesson is rejected, its evidence is gone or its records are others', async () => {
  const gone = await approved()
  expect(await gone.ask(undefined, { ...gone.d, evidence: memoryEvidence() })).toEqual(unknown('on-hold', ['evidence-missing']))
  must(await changeLesson(gone.d.store, REALM, gone.parts.lessons[0], 'reject'))
  expect(await gone.ask()).toEqual(unknown('records-changed'))

  const swapped = await approved()
  const other = memoryStore()
  const parts = comparison({ lesson: { text: 'Another lesson altogether.' } })
  for (const record of [parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) must(await other.put(record, null))
  expect(await swapped.ask(undefined, { ...swapped.d, store: other })).toEqual(unknown('records-changed'))
})

test('as Queue-tea ships, a result approved before its scorer lost its protection is unknown, with the reason', async () => {
  const { d, installed } = await approved()
  const said = must(await shipped(d, REALM, ROLE, installed))
  expect(said).toEqual(unknown('on-hold', ['evaluator-not-protected', 'too-many-calls']))
})

test('protection is for one scorer of one evaluator, so a new scorer starts without it', () => {
  const list = [{ origin: 'brewmark', scorer: 'rubric-2' }]
  expect(isProtected({ origin: 'brewmark', scorer: 'rubric-2' }, list)).toBe(true)
  for (const other of [{ origin: 'brewmark', scorer: 'rubric-3' }, { origin: 'brewmark', scorer: 'rubric-1' }, { origin: 'other', scorer: 'rubric-2' }]) expect(isProtected(other, list)).toBe(false)
  expect(isProtected({ origin: 'brewmark', scorer: 'rubric-2' })).toBe(false)
})
