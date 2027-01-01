// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, expect, it, vi } from 'vitest'

import type { AcademyKept, AcademyLearning } from '../../../../../shared/academy'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { t } from '../../../../l10n/en'
import { fakeEngine } from '../../../../test_support'
import { useLearning } from '../state_management/learning_store'
import { LearningPanel } from './learning_panel'

const words = t.academy.learning
const OFF: AcademyLearning = { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 }
const row = (quest: string, title: string | null = `Quest ${quest}`): AcademyKept => ({ quest, title, finished: '2026-12-29T10:00:00Z', says: '2 checks passed, 1 failed · 42 min' })
const ON: AcademyLearning = { ...OFF, isOn: true, sortedAt: '2026-12-29T10:00:00Z', kept: [row('t-1'), row('t-2', null), row('t-3')], review: [{ ...row('t-1'), reason: 'Its last check failed.' }], fine: 1, waiting: 1 }
const ok = (data: AcademyLearning): Reply<AcademyLearning> => ({ ok: true, data })

const REALM = { key: 'a-000001', name: 'alpha' }
// The page holds the switch's state, so its empty text and this panel agree.
const Held = ({ engine, onImport }: { engine: EngineApi; onImport: (quest: string) => void }) => <LearningPanel engine={engine} realm={REALM} learning={useLearning(engine, REALM.key)} blockedImport={null} onImport={onImport} onBlocked={() => {}} />

const show = async (first: AcademyLearning, over: Partial<EngineApi> = {}) => {
  const onImport = vi.fn()
  const { engine } = fakeEngine({ readAcademyLearning: async () => ok(first), ...over })
  await act(async () => void render(<div class="rm"><Held engine={engine} onImport={onImport} /></div>))
  const box = (await waitFor(() => { const one = document.querySelector('details.ac-learning'); if (one === null) throw new Error('not yet'); return one })) as HTMLDetailsElement
  box.open = true
  return { box, onImport }
}
const press = async (name: string | RegExp, at: HTMLElement = document.body) => {
  const one = within(at).getByRole('button', { name })
  one.focus()
  await act(async () => void fireEvent.click(one))
}
const summary = () => document.querySelector('details.ac-learning > summary')!.textContent
afterEach(cleanup)

it('off, it says what turning it on would keep and never keep, and one button turns it on for this realm', async () => {
  const setAcademyLearning = vi.fn(async () => ok({ ...OFF, isOn: true }))
  const { box } = await show(OFF, { setAcademyLearning })
  expect(summary()).toBe(words.summary('off', 0))
  expect(within(box).getByText(words.keeps('alpha'))).toBeTruthy()
  expect(within(box).getByText(words.never)).toBeTruthy()
  expect(within(box).getAllByRole('button')).toHaveLength(1)
  await press(words.turnOn('alpha'))
  expect(setAcademyLearning).toHaveBeenCalledWith('a-000001', 'on')
  expect(summary()).toBe(words.summary('on', 0))
  await waitFor(() => expect(document.activeElement?.textContent).toBe(words.nowOn('alpha')))
})

it('on, it lists what is worth a look with its reason, and offers to import it or set it aside', async () => {
  const setAsideAcademyOutcome = vi.fn(async () => ok({ ...ON, review: [] }))
  const { box, onImport } = await show(ON, { setAsideAcademyOutcome })
  expect(summary()).toBe(words.summary('on', 1))
  const list = within(box).getByRole('list', { name: words.reviewLabel })
  expect(within(list).getAllByRole('listitem').map(li => li.querySelector('.ac-learned')!.textContent)).toEqual(['Quest t-1Its last check failed.2 checks passed, 1 failed · 42 min'])
  await press(words.importLabel('Quest t-1'), list)
  expect(onImport).toHaveBeenCalledWith('t-1')
  await press(words.asideLabel('Quest t-1'), list)
  expect(setAsideAcademyOutcome).toHaveBeenCalledWith('a-000001', 't-1')
  expect(summary()).toBe(words.summary('on', 0))
  await waitFor(() => expect(document.activeElement?.textContent).toBe(words.asideNow))
})

it('pauses and resumes the sorting, and turns off', async () => {
  let now = ON
  const setAcademyLearning = vi.fn(async (_: string, to: string) => ok((now = to === 'off' ? { ...now, isOn: false, isPaused: false } : { ...now, isPaused: to === 'pause' })))
  await show(ON, { setAcademyLearning })
  await press(words.pause)
  expect(summary()).toBe(words.summary('paused', 1))
  await press(words.resume)
  await press(words.turnOff)
  expect(setAcademyLearning.mock.calls.map(c => c[1])).toEqual(['pause', 'resume', 'off'])
  expect(summary()).toBe(words.summary('off', 1))
})

it('shows everything it keeps, deletes one at once, and asks before it deletes all, though it is off', async () => {
  const deleteAcademyOutcomes = vi.fn(async (_: string, quest: string | null) => ok({ ...ON, isOn: false, review: [], kept: quest === null ? [] : ON.kept.filter(k => k.quest !== quest) }))
  const { box } = await show({ ...ON, isOn: false }, { deleteAcademyOutcomes })
  const kept = within(box).getByText(words.everything(3)).closest('details')!
  kept.open = true
  expect(within(kept).getAllByRole('listitem')).toHaveLength(3)
  expect(within(kept).getByText(words.gone)).toBeTruthy()
  await press(words.deleteLabel('Quest t-1'), kept)
  expect(deleteAcademyOutcomes).toHaveBeenCalledWith('a-000001', 't-1')
  await press(words.deleteAll, kept)
  expect(deleteAcademyOutcomes).toHaveBeenCalledTimes(1)
  expect(document.activeElement?.textContent).toBe(t.academy.cancel)
  await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
  expect(deleteAcademyOutcomes).toHaveBeenLastCalledWith('a-000001', null)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(within(box).queryByText(words.everything(0))).toBeNull()
})

it('a change that failed says why and keeps what was there; a damaged file is off and says so', async () => {
  const setAcademyLearning = vi.fn(async () => ({ ok: false as const, error: { message: 'The disk is full.' } }))
  const { box } = await show(ON, { setAcademyLearning })
  await press(words.turnOff)
  expect((await within(box).findByRole('alert')).textContent).toContain('The disk is full.')
  expect(summary()).toBe(words.summary('on', 1))
  cleanup()
  const damaged = await show({ ...OFF, isDamaged: true })
  expect(within(damaged.box).getByText(words.damaged)).toBeTruthy()
})
