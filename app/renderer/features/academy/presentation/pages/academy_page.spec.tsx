// @vitest-environment jsdom
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { emptyRecord } from '../../../../../../hooks/shared/records/data/datasources/record_source'
import { createLogger } from '../../../../../main/core/logger'
import { nodeHost } from '../../../../../main/core/node_host'
import * as mac from '../../../../../main/core/platform/mac'
import { academyApi } from '../../../../../main/features/teach/api/academy_api'
import type { AcademyDeps } from '../../../../../main/features/teach/api/academy_api'
import { evidenceOf, real, recordsOf, textOf } from '../../../../../main/features/teach/domain/academy_file_fixtures'
import { FILE_WORDS, SAYS } from '../../../../../main/features/teach/domain/academy_words'
import { makeTask } from '../../../../../main/features/tasks/api/fixtures'
import type { AcademyLesson, AcademyLive, AcademyRun, AcademyView } from '../../../../../shared/academy'
import type { EngineApi } from '../../../../../shared/engine_api'
import { App } from '../../../../app/app'
import { t } from '../../../../l10n/en'
import { ACADEMY, fakeEngine, projectRow } from '../../../../test_support'
import { createWorkspace } from '../../../workspace/state_management/workspace_store'

const KEY = 'a-000001'
const OTHER = 'b-000002'
let home: string
let api: ReturnType<typeof academyApi>
let listeners: Set<(live: AcademyLive | null) => void>
const log = createLogger('dev', () => {})

// The Academy's own main half, over real files, so what a button does here is what it does in the app.
const realAcademy = (paceMs = 0, change: Partial<AcademyDeps> = {}): Partial<EngineApi> => {
  api = academyApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), home, now: Date.now, log, offsetMinutes: () => 0, newId: () => 't-new',
    terminal: async () => 'terminal', launcher: mac, copy: () => {}, tell: live => act(() => listeners.forEach(one => one(live))), probe: async () => [], chooseSave: async () => join(home, 'out.json'), chooseOpen: async () => ({ path: join(home, 'in.json'), bytes: 1 }), paceMs, ...change,
  })
  const { isBusy: _, settled: __, ...calls } = api

  return { ...calls, onAcademyRun: listener => { listeners.add(listener); return () => listeners.delete(listener) }, listProjects: async () => ({ ok: true, data: [projectRow(KEY), projectRow(OTHER)] }) }
}
const show = async (over: Partial<EngineApi>, hash = '#/academy', width = 1440) => {
  window.innerWidth = width
  window.location.hash = hash
  const faked = fakeEngine(over)
  const workspace = createWorkspace(faked.engine)
  await act(async () => {
    render(<App workspace={workspace} engine={faked.engine} />)
    await workspace.start()
    // With more than one realm, none is picked until the person picks.
    await workspace.pick(KEY)
  })

  return { ...faked, workspace }
}
const button = (name: string | RegExp) => screen.findByRole('button', { name })
const press = async (name: string | RegExp) => {
  const one = await button(name)
  one.focus()
  await act(async () => void fireEvent.click(one))
}
const key = (value: string, over: object = {}, target: Element | Window = document.activeElement ?? window) => act(async () => void fireEvent.keyDown(target, { key: value, ...over }))
// What happened is said on the status line, which takes the focus the pressed button lost.
const statusSays = (text: string) => waitFor(() => {
  expect(document.querySelector('.ac-said')?.textContent).toBe(text)
  expect(document.activeElement).toBe(document.querySelector('.ac-said'))
})
const dialog = () => within(screen.getByRole('dialog'))
const pane = (name: string) => screen.getByRole('region', { name })

// From an empty Academy to a reviewed practice lesson, by its buttons.
const toReviewed = async () => {
  await press(t.academy.addPractice)
  await press(t.academy.draft)
  await screen.findByRole('form', { name: t.academy.editLabel('L-1') })
  await press(t.academy.save)
  await statusSays(t.academy.saved)
  await press(t.academy.review)
  await statusSays(t.academy.reviewedNow)
}

beforeEach(async () => {
  listeners = new Set()
  home = (await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-academy-ui-')))).replaceAll('\\', '/')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  for (const [id, name] of [[KEY, 'a'], [OTHER, 'b']] as const) {
    await writeFile(join(home, '.queue-tea/projects', `${id}.json`), JSON.stringify({
      ...emptyRecord(name, join(home, name)),
      tasks: [{ ...makeTask({ id: 't-done', title: 'Fix the details pane' }), state: 'done', finished: '2026-12-20T10:00:00.000Z', messages: ['The pane goes stale.'], description: `Use password = ${'hunter2'.repeat(2)}` }],
    }))
  }
})
afterEach(async () => {
  cleanup()
  window.innerWidth = 1280
  await api?.settled()
  await rm(home, { recursive: true, force: true, maxRetries: 5 })
})

describe('an empty Academy while learning is off', () => {
  const learning = { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 }
  const slot = () => document.querySelector<HTMLElement>('.ac-page .state-slot')!

  it('says so, and turns it on from there with the switch’s own action', async () => {
    const setAcademyLearning = vi.fn(async () => ({ ok: true as const, data: { ...learning, isOn: true } }))
    await show({ ...realAcademy(), setAcademyLearning })
    expect(await screen.findByRole('heading', { name: t.academy.emptyOffTitle('a') })).toBeTruthy()
    const head = () => (document.querySelector('.ac-page .page-h')?.textContent ?? '').replace(/\s+/g, ' ')
    expect(screen.getByRole('heading', { level: 1, name: 'Tea-ch’s Academy' })).toBeTruthy()
    expect(head()).toContain('Lessons Learning is off')
    // Off is said once up there, by the state.
    expect(head().match(/off/gi)).toHaveLength(1)
    expect(screen.queryByText(t.academy.emptyTitle)).toBeNull()

    const turnOn = within(slot()).getByRole('button', { name: t.academy.learning.turnOn('a') })
    expect(turnOn.className).toBe('btn primary')
    expect(within(slot()).getAllByRole('button')[0]).toBe(turnOn)
    await act(async () => void fireEvent.click(turnOn))
    expect(setAcademyLearning).toHaveBeenCalledWith(KEY, 'on')
    await statusSays(t.academy.learning.nowOn('a'))
    expect(screen.getByRole('heading', { name: t.academy.emptyTitle })).toBeTruthy()
    expect(head()).toContain('Lessons Ready')
    expect(screen.getByText(t.academy.line('a'))).toBeTruthy()
    expect(within(slot()).queryByRole('button', { name: t.academy.learning.turnOn('a') })).toBeNull()
    // The switch at the foot of the page knows it too.
    expect(document.querySelector('details.ac-learning > summary')!.textContent).toBe(t.academy.learning.summary('on', 0))
  })

  it('says why on the page when it couldn’t be turned on', async () => {
    await show({ ...realAcademy(), setAcademyLearning: async () => ({ ok: false as const, error: { message: 'The disk is full.' } }) })
    await screen.findByRole('heading', { name: t.academy.emptyOffTitle('a') })
    await act(async () => void fireEvent.click(within(slot()).getByRole('button', { name: t.academy.learning.turnOn('a') })))
    await waitFor(() => expect(document.querySelector('.ac-problem')?.textContent).toContain('The disk is full.'))
    expect(screen.getByRole('heading', { name: t.academy.emptyOffTitle('a') })).toBeTruthy()
  })

  it('on, it only says there is nothing to learn from yet', async () => {
    await show({ ...realAcademy(), readAcademyLearning: async () => ({ ok: true as const, data: { ...learning, isOn: true } }) })
    expect(await screen.findByRole('heading', { name: t.academy.emptyTitle })).toBeTruthy()
    expect(within(slot()).queryByRole('button', { name: t.academy.learning.turnOn('a') })).toBeNull()
  })
})

describe('the practice loop, by its buttons', () => {
  it('goes from an empty Academy to a result that can’t be approved, and says why', async () => {
    await show(realAcademy())
    expect(await screen.findByText(t.academy.emptyOffLine)).toBeTruthy()
    const first = within(document.querySelector<HTMLElement>('.ac-empty')!).getByRole('button', { name: t.academy.learning.turnOn('a') })
    await waitFor(() => expect(document.activeElement).toBe(first))

    await press(t.academy.addPractice)
    await statusSays(t.academy.imported)
    expect(screen.getAllByText('Synthetic').length).toBeGreaterThan(0)
    await press(t.academy.draft)
    const form = await screen.findByRole('form', { name: t.academy.editLabel('L-1') })
    await waitFor(() => expect(document.activeElement).toBe(within(form).getByLabelText('When *')))
    expect(screen.getByText(t.academy.saveFirst)).toBeTruthy()
    await press(t.academy.save)
    await statusSays(t.academy.saved)
    expect(screen.getByText(SAYS.reviewFirst)).toBeTruthy()
    await press(t.academy.review)
    await statusSays(t.academy.reviewedNow)

    await press(t.academy.run)
    await statusSays(t.academy.endedHere('Practice'))
    const result = pane(t.academy.practiceRun)
    expect(within(result).getByText('Better').nextElementSibling!.textContent).toBe('2')
    const approve = within(result).getByRole('button', { name: t.academy.approve })
    expect(approve.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(approve.getAttribute('aria-describedby')!)!.textContent).toBe(SAYS.practiceResult)
    await press(t.academy.approve)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(approve)
  })

  it('stops a running comparison with ⌘., keeps its record, and runs again only for a reason', async () => {
    await show(realAcademy(60))
    await toReviewed()
    await press(t.academy.run)
    const stop = await button(t.academy.stop)
    await waitFor(() => expect(document.activeElement).toBe(stop))
    await waitFor(() => expect(screen.getByText(t.academy.pair(2, 3))).toBeTruthy())
    expect(screen.getByRole('button', { name: t.academy.reject }).getAttribute('aria-disabled')).toBe('true')
    await key('.', { metaKey: true })
    await statusSays(t.academy.endedHere('Stopped'))
    expect(screen.getByText(SAYS.stopped(2, 3))).toBeTruthy()
    expect(within(pane(t.academy.practiceRun)).getByText('Stopped')).toBeTruthy()

    await key('Enter', { ctrlKey: true })
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(dialog().getByText(t.academy.whyRequired)).toBeTruthy()
    fireEvent.input(dialog().getByLabelText(`${t.academy.why} *`), { target: { value: 'To see it finish.' } })
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    await statusSays(t.academy.endedHere('Practice'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText(t.academy.whyLine('To see it finish.'))).toBeTruthy()
    expect(screen.getByText(t.academy.earlier(1))).toBeTruthy()
  })

  it('rejects a lesson only once asked, and then offers nothing more to do with it', async () => {
    await show(realAcademy())
    await toReviewed()
    await press(t.academy.reject)
    expect(document.activeElement?.textContent).toBe(t.academy.cancel)
    await act(async () => void fireEvent.click(dialog().getByText(t.academy.cancel)))
    expect(screen.queryByRole('dialog')).toBeNull()
    await press(t.academy.reject)
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    await statusSays(t.academy.rejected)
    for (const name of [t.academy.run, t.academy.reject, t.academy.redraft, t.academy.review, t.academy.approve]) expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('a run goes on through a realm switch, shows there, stops from there, and the pick is cleared', async () => {
    const { workspace } = await show(realAcademy(80))
    await toReviewed()
    await press(t.academy.run)
    await button(t.academy.stop)
    await act(async () => void (await workspace.pick(OTHER)))
    await screen.findByRole('heading', { name: t.academy.emptyOffTitle('b') })
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
    expect(screen.getByText(new RegExp(t.academy.busyHere('a')))).toBeTruthy()
    expect(screen.queryByText('L-1', { exact: false })).toBeNull()
    await press(t.academy.stop)
    await act(async () => { await api.settled() })
    await waitFor(() => expect(screen.queryByText(new RegExp(t.academy.busyHere('a')))).toBeNull())
    await act(async () => void (await workspace.pick(KEY)))
    await press(/Lessons 1/)
    await press(/^L-1/)
    expect(within(pane(t.academy.practiceRun)).getByText('Stopped')).toBeTruthy()
  })
})

describe('importing a quest', () => {
  it('shows every field, leaves out what looks like a key, and stores only what stays ticked', async () => {
    await show(realAcademy())
    await press(t.academy.importOpen)
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(dialog().getByText(t.academy.questRequired)).toBeTruthy()
    const quest = await dialog().findByRole('radio', { name: /Fix the details pane/ })
    await act(async () => void fireEvent.click(quest))
    expect(await screen.findByText(/looks like a key/)).toBeTruthy()
    expect(document.body.textContent).not.toContain('hunter2')
    const ticks = () => dialog().getAllByRole<HTMLInputElement>('checkbox')
    const kept = ticks().length
    for (let at = 0; at < kept; at += 1) {
      await act(async () => void fireEvent.click(ticks()[at]!))
      await waitFor(() => expect(ticks()[at]!.checked).toBe(false))
    }
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(dialog().getByText(t.academy.keepOne)).toBeTruthy()
    await act(async () => void fireEvent.click(ticks()[0]!))
    await waitFor(() => expect(ticks()[0]!.checked).toBe(true))
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    await statusSays(t.academy.imported)
    // Only the ticked field is on disk, and shown back.
    await waitFor(() => expect(document.querySelector('.ac-text')?.textContent).toContain('Fix the details pane'))
    expect(document.querySelector('.ac-text')!.textContent).not.toContain('The pane goes stale.')
    const draft = screen.getByRole('button', { name: t.academy.draft })
    expect(document.getElementById(draft.getAttribute('aria-describedby')!)!.textContent).toBe(SAYS.unknownCause)
    await press(t.academy.importOpen)
    expect(await screen.findByText(t.academy.alreadyIn('Fix the details pane'))).toBeTruthy()
  })
})

const run = (over: Partial<AcademyRun> = {}): AcademyRun => ({
  id: 'run-1', state: 'finished', isPractice: false, compares: 'lesson', started: '2026-12-20T10:00:00Z', why: null, outcome: 'qualified', says: SAYS.qualified, pairs: { improved: 20, regressed: 0, tied: 0, invalid: 0 }, critical: 'held',
  model: 'gpt-oss:20b', evaluator: 'BrewMark', baseline: 'sha256:aaaaaaaa11', candidate: 'sha256:cccccccc22', approve: { blocked: null }, seen: { receipt: 'r', scores: 's', head: null }, details: null, ...over,
})
const free = { blocked: null }
const lessonOf = (over: Partial<AcademyLesson> = {}): AcademyLesson => ({
  id: 'lesson-1-r2', name: 'L-1', version: 'v2', status: 'reviewed', source: 'observed', role: 'review', sources: ['e-1'], created: '2026-12-19T10:00:00Z', runs: [run()],
  form: 'rule', trigger: 'When A', text: 'Do B', given: 'Do B', counterexample: 'Not C', reviewWhen: 'Look D', can: { edit: free, review: free, reject: free, redraft: free, run: free }, ...over,
})
const viewOf = (over: Partial<AcademyView> = {}): AcademyView => ({
  ...ACADEMY, evidence: [{ id: 'e-1', title: 'The pane went stale', source: 'observed', quest: 't-1', added: '2026-12-19T10:00:00Z', diagnosis: { cause: 'It skipped a step', alternatives: ['It misused a tool'], checks: ['Try once more.'] }, lessons: ['lesson-1-r2'], draft: free, affects: { lessons: ['L-1'], results: 1, isInUse: true }, remove: free }, { id: 'e-2', title: 'Another', source: 'user-reported', quest: null, added: '2026-12-19T10:00:00Z', diagnosis: { cause: null, alternatives: [], checks: ['Run it again.'] }, lessons: [], draft: { blocked: SAYS.unknownCause }, affects: { lessons: [], results: 0, isInUse: false }, remove: free }],
  lessons: [lessonOf()], ...over,
})
const reading = (view: AcademyView) => vi.fn(async () => ({ ok: true as const, data: view }))
const changed = (view: AcademyView) => vi.fn(async () => ({ ok: true as const, data: { view, result: 'x' } }))
describe('a lesson as steps, and what it is qualified for', () => {
  it('a draft can be written as steps: too few are refused under the field, and the saved lesson shows them numbered', async () => {
    await show(realAcademy())
    await press(t.academy.addPractice)
    await press(t.academy.draft)
    const form = await screen.findByRole('form', { name: t.academy.editLabel('L-1') })
    await waitFor(() => expect(document.activeElement).toBe(within(form).getByLabelText('When *')))
    expect((within(form).getByLabelText(/^One instruction/) as HTMLInputElement).checked).toBe(true)
    await act(async () => void fireEvent.click(within(form).getByLabelText(/^Steps, in order/)))
    const steps = within(form).getByLabelText(`${t.academy.stepsField} *`)
    fireEvent.input(steps, { target: { value: '1. Select one item.' } })
    await press(t.academy.save)
    expect(within(form).getByText('Write 2 to 8 steps, one on each line. There is 1 now.')).toBeTruthy()
    fireEvent.input(steps, { target: { value: '1. Select one item.\n2. Check the details are its own.\n' } })
    await press(t.academy.save)
    await statusSays(t.academy.saved)
    expect(within(document.querySelector<HTMLElement>('.ac-fields')!).getAllByRole('listitem').map(li => li.textContent)).toEqual(['Select one item.', 'Check the details are its own.'])
    expect(document.querySelector('pre.ac-text')!.textContent).toBe('+ Work in these steps, in order:\n1. Select one item.\n2. Check the details are its own.')
    expect(screen.getByText(t.academy.whatChangesLine.steps)).toBeTruthy()
    // Changing it again starts from steps.
    await press(t.academy.edit)
    expect((screen.getByLabelText(/^Steps, in order/) as HTMLInputElement).checked).toBe(true)
  })

  it('lists each helper and kind of task as qualified with its receipt, or unknown with the reason, and offers nothing to press', async () => {
    const readAcademyStandings = vi.fn(async () => ({ ok: true as const, data: [
      { role: 'review', family: 'legs', isQualified: true, says: 'Qualified.', receipt: 'sha256:0123456789', until: '2027-03-16T09:30:00Z' },
      { role: 'review', family: 'sets', isQualified: false, says: 'Unknown: it is old.', receipt: null, until: null },
      { role: 'tea-dd', family: null, isQualified: false, says: 'Unknown: no result.', receipt: null, until: null },
    ] }))
    await show({ readAcademy: reading(viewOf()), readAcademyStandings })
    const summary = await screen.findByText(t.academy.standings.summary(1))
    const box = summary.closest('details')!
    expect(within(box).getAllByRole('row').map(r => r.textContent)).toEqual([
      'HelperKind of taskStanding', 'reviewlegs● Qualified. Receipt 01234567…, good until 16 Mar.', 'reviewsets○ Unknown: it is old.', 'tea-ddAnything○ Unknown: no result.',
    ])
    expect(box.querySelectorAll('button, a, input, select')).toHaveLength(0)
    expect(readAcademyStandings).toHaveBeenCalledWith(KEY)
  })

  it('reads it again when the model is checked again, and says unknown when it can’t be read', async () => {
    const readAcademyStandings = vi.fn(async () => ({ ok: false as const, error: { message: 'busy' } }))
    await show({ readAcademy: reading(viewOf()), readAcademyStandings })
    expect(await screen.findByText(t.academy.standings.failed)).toBeTruthy()
    const before = readAcademyStandings.mock.calls.length
    await press(t.academy.checkAgain)
    await waitFor(() => expect(readAcademyStandings.mock.calls.length).toBe(before + 1))
  })
})

describe('deleting and exporting', () => {
  it('names what depends on it, deletes only once asked, and moves on to the next row', async () => {
    const deleteAcademyEvidence = vi.fn(async () => ({ ok: true as const, data: { view: viewOf({ evidence: viewOf().evidence.slice(1), lessons: [lessonOf({ status: 'on-hold' })] }), result: null } }))
    await show({ readAcademy: reading(viewOf()), deleteAcademyEvidence })
    await press(/The pane went stale/)
    await press(t.academy.remove)
    expect(document.activeElement?.textContent).toBe(t.academy.cancel)
    expect(dialog().getByText('Lesson L-1 learned from it and goes on hold; 1 result stops counting.')).toBeTruthy()
    expect(dialog().getByText(t.academy.removeInUse)).toBeTruthy()
    expect(deleteAcademyEvidence).not.toHaveBeenCalled()
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(deleteAcademyEvidence).toHaveBeenCalledWith(KEY, 'e-1')
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-row="e-2"]')))
    expect(screen.queryByText('The pane went stale')).toBeNull()
  })

  it('a cancelled export says nothing, and one that failed says why', async () => {
    const exportAcademy = vi.fn().mockResolvedValueOnce({ ok: true, data: null }).mockResolvedValueOnce({ ok: false, error: { message: SAYS.exportFull } })
    await show({ readAcademy: reading(viewOf()), exportAcademy })
    await press(t.academy.export)
    expect(exportAcademy).toHaveBeenCalledWith(KEY)
    await press(t.academy.export)
    expect(await screen.findByText(SAYS.exportFull)).toBeTruthy()
    // By now the cancelled one has answered too.
    expect(document.body.textContent).not.toContain('Exported')
  })

  it('over the real store: the text is gone, its lesson can’t be used, and an export holds only what is left', async () => {
    await show(realAcademy())
    await toReviewed()
    await press(/Evidence 1/)
    await press(/^Practice example/)
    await press(t.academy.remove)
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    await waitFor(() => expect(screen.getByText(t.academy.removed)).toBeTruthy())
    await waitFor(() => expect(document.activeElement?.textContent).toBe(t.academy.importOpen))
    await press(/Lessons 1/)
    await press(/^L-1/)
    expect(screen.getByText(t.academy.statusLines['on-hold'])).toBeTruthy()
    expect(screen.getAllByText(SAYS.sourceGone).length).toBeGreaterThan(0)
    await press(t.academy.export)
    await waitFor(() => expect(screen.getByText(t.academy.exported('out.json', 1))).toBeTruthy())
    expect(JSON.parse(await readFile(join(home, 'out.json'), 'utf8'))).toMatchObject({ realm: KEY, records: expect.not.arrayContaining([expect.objectContaining({ kind: 'evidence' })]) })
  })
})

describe('importing results', () => {
  const text = (from = KEY) => textOf(recordsOf(real({}, evidenceOf('It gave a woodlouse twelve legs.', from))), from)

  it('opens the lesson it brought, with the numbers its verdict rests on and why it can’t be approved', async () => {
    await writeFile(join(home, 'in.json'), text())
    await show(realAcademy())
    await press(t.academy.importResults)
    await statusSays(t.academy.resultsImported('in.json', 1))
    expect(screen.getByText(/^Applies to tea-dd in .+ only\.$/)).toBeTruthy()
    const shown = within(pane(t.academy.comparison))
    expect(shown.getAllByRole('row').map(r => r.textContent)).toEqual([
      'FamilyWithoutWith', 'late-reply · what the lesson is for0 of 2020 of 20', 'guarded1 of 11 of 1', 'stale-list1 of 11 of 1',
    ])
    expect(shown.getByText('On what the lesson is for: +100 points. Allowing for luck, somewhere from +100 points to +100 points.')).toBeTruthy()
    expect(shown.getByText(t.academy.kinds(20, 20))).toBeTruthy()
    expect(shown.getByText("its evaluator doesn't keep the answers protected")).toBeTruthy()
    expect(shown.getAllByText(SAYS.goodNumbers).length).toBeGreaterThan(0)
    await press(t.academy.importResults)
    await statusSays(t.academy.resultsAlready('in.json', 1))
  })

  it('cancelled says nothing, and a file that can’t be used says why', async () => {
    await writeFile(join(home, 'in.json'), text(OTHER))
    const chooseOpen = vi.fn().mockResolvedValueOnce(null).mockResolvedValue({ path: join(home, 'in.json'), bytes: 1 })
    await show(realAcademy(0, { chooseOpen }))
    await press(t.academy.importResults)
    await waitFor(() => expect(chooseOpen).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: t.academy.importResults }).disabled).toBe(false))
    expect(document.querySelector('.ac-said')).toBeNull()
    await press(t.academy.importResults)
    expect(await screen.findByText(FILE_WORDS['other-realm'])).toBeTruthy()
  })

  it('says what has no score and what wasn’t measured', async () => {
    const details = { families: [{ name: 'legs', isTarget: true, of: 27, before: 20, after: 18, noScore: 1 }], gain: -0.07, interval: [-0.2, 0.04] as const, kinds: 1, kindsNeeded: 20, costs: { before: { ms: 90_000, tokens: 12_345 }, after: { ms: null, tokens: null } }, blockers: [] }
    await show({ readAcademy: reading(viewOf({ lessons: [lessonOf({ runs: [run({ outcome: 'regressed', details })] })] })) })
    await press(/Lessons 1/)
    await press(/^L-1/)
    for (const said of [/1 with no score/, /−7 points\. Allowing for luck, somewhere from −20 points to \+4 points/, /Tried on 1 kind of task; a real answer needs 20/, /1\.5 min, 12,345 tokens → time not all measured, tokens not all measured/]) expect(screen.getByText(said)).toBeTruthy()
    expect(screen.queryByText(t.academy.blockers)).toBeNull()
    expect(screen.queryByText(t.academy.pickingLine)).toBeNull()
    cleanup()
    await show({ readAcademy: reading(viewOf({ lessons: [lessonOf({ runs: [run({ compares: 'picking', details })] })] })) })
    await press(/Lessons 1/)
    await press(/^L-1/)
    expect(within(pane(t.academy.comparison)).getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Family', 'Always', 'When it fits'])
    expect(screen.getByText(/^Cost, always → when it fits: 1\.5 min/)).toBeTruthy()
    expect(screen.getByText(t.academy.pickingLine)).toBeTruthy()
    // Its target is what picking is for, not what the lesson is for.
    expect(screen.queryByText(/what the lesson is for/i)).toBeNull()
    expect(screen.getByText(/· what picking is for/)).toBeTruthy()
    expect(screen.getByText(/^On what picking is for: /)).toBeTruthy()
  })
})

const inUse = { status: 'active' as const, role: 'review', lesson: 'L-1', since: '2026-12-20T11:00:00Z', profile: 'sha256:cccccccc22', before: 'sha256:aaaaaaaa11', head: 'act-1' }

describe('approving and rolling back', () => {
  it('asks with both profiles named, sends back exactly what was shown, and rolls back the same way', async () => {
    const after = viewOf({ inUse, lessons: [lessonOf({ status: 'in-use' })] })
    const approveAcademyRun = changed(after)
    const rollBackAcademy = changed(viewOf())
    await show({ readAcademy: reading(viewOf()), approveAcademyRun, rollBackAcademy })
    await press(/Lessons 1/)
    await press(/^L-1/)
    await press(t.academy.approve)
    expect(document.activeElement?.textContent).toBe(t.academy.cancel)
    expect(dialog().getByText('Now: the original profile (aaaaaaaa…) → After: lesson profile L-1 (cccccccc…)')).toBeTruthy()
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(approveAcademyRun).toHaveBeenCalledWith('a-000001', 'run-1', { receipt: 'r', scores: 's', head: null })
    await statusSays(t.academy.approved)
    expect(screen.getByText(/Reviews use lesson profile L-1, since 20 Dec/)).toBeTruthy()

    await press(t.academy.rollBack)
    expect(dialog().getByText('Now: lesson profile L-1 (cccccccc…) → After: the profile before it (aaaaaaaa…)')).toBeTruthy()
    expect(rollBackAcademy).not.toHaveBeenCalled()
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect(rollBackAcademy).toHaveBeenCalledWith('a-000001', 'act-1')
    await statusSays(t.academy.rolledBack)
    expect(screen.getByText(t.academy.original)).toBeTruthy()
  })

  it('a refused approval stays in its dialog, and nothing is said to have changed', async () => {
    const readAcademy = reading(viewOf())
    await show({ readAcademy, approveAcademyRun: vi.fn(async () => ({ ok: false as const, error: { message: SAYS.changed } })) })
    await press(/Lessons 1/)
    await press(/^L-1/)
    await press(t.academy.approve)
    const reads = readAcademy.mock.calls.length
    await act(async () => void fireEvent.submit(screen.getByRole('dialog')))
    expect((await dialog().findByRole('alert')).textContent).toBe(SAYS.changed)
    expect(readAcademy.mock.calls.length).toBeGreaterThan(reads)
    expect(document.querySelector('.ac-said')).toBeNull()
  })
})

describe('keys, focus and a narrow window', () => {
  it('↑ and ↓ walk the list with the focus, and stay out of the way of typing', async () => {
    await show({ readAcademy: reading(viewOf({ lessons: [lessonOf({ status: 'draft', runs: [] })] })) })
    const first = await button(/The pane went stale/)
    await waitFor(() => expect(document.activeElement).toBe(first))
    await key('ArrowDown')
    expect(document.activeElement).toBe(await button(/^Another/))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Another')
    await key('ArrowUp')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('The pane went stale')
    await press(/Lessons 1/)
    await press(/^L-1/)
    await press(t.academy.edit)
    const field = screen.getByLabelText('When *')
    await key('ArrowDown', {}, field)
    expect(document.activeElement).toBe(field)
    await key('Enter', { metaKey: true }, field)
    expect(document.activeElement).toBe(field)
    expect(screen.getAllByText(new RegExp(t.academy.saveFirst)).length).toBeGreaterThan(1)
  })

  it('narrow, one pane shows: opening moves to its title, Esc goes back to its row, and the foot holds the next step', async () => {
    await show({ readAcademy: reading(viewOf()) }, '#/academy', 900)
    await press(/^Another/)
    expect(document.querySelector('.ac-left')).toBeNull()
    expect(document.activeElement).toBe(document.getElementById('ac-title'))
    const foot = document.querySelector<HTMLElement>('.ac-foot')!
    expect(within(foot).getByText(SAYS.unknownCause)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: t.academy.draft })).toHaveLength(1)
    await key('Escape')
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-row="e-2"]')))
    await press(/Lessons 1/)
    await press(/^L-1/)
    expect(within(document.querySelector<HTMLElement>('.ac-foot')!).getByRole('button', { name: t.academy.runAgain })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: t.academy.runAgain })).toHaveLength(1)
  })

  it('no key acts behind an open dialog', async () => {
    const runAcademyComparison = changed(viewOf())
    await show({ readAcademy: reading(viewOf({ lessons: [lessonOf({ runs: [] })] })), runAcademyComparison })
    await press(/Lessons 1/)
    await press(/^L-1/)
    await press(t.academy.reject)
    await key('Enter', { ctrlKey: true }, window)
    expect(runAcademyComparison).not.toHaveBeenCalled()
    await key('Escape')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('what it says when something is wrong', () => {
  it('no realm, a failed read with a retry, and an item that went away', async () => {
    let answer: Awaited<ReturnType<EngineApi['readAcademy']>> = { ok: false, error: { message: 'Its files may be busy.' } }
    const { fire } = await show({ readAcademy: async () => answer })
    expect(await screen.findByText('Its files may be busy.')).toBeTruthy()
    expect(screen.getByText(t.academy.evaluator)).toBeTruthy()
    answer = { ok: true, data: viewOf() }
    await press(t.failed.tryAgain)
    await press(/^Another/)
    answer = { ok: true, data: viewOf({ evidence: viewOf().evidence.slice(0, 1) }) }
    await act(async () => fire())
    expect(await screen.findByText(t.academy.gone)).toBeTruthy()
    cleanup()
    // With no realm to pick, it offers to open a folder, as every page does.
    await show({ listProjects: async () => ({ ok: true, data: [] }) })
    expect(await screen.findByRole('button', { name: t.firstRun.open })).toBeTruthy()
  })

  it('an edit keeps its words when the Academy changes under it, and a refused save can be pressed again', async () => {
    let view = viewOf({ lessons: [lessonOf({ status: 'draft', runs: [] })] })
    const saveAcademyLesson = vi.fn<EngineApi['saveAcademyLesson']>(async () => ({ ok: false, error: { message: SAYS.changed } }))
    const { fire } = await show({ readAcademy: async () => ({ ok: true, data: view }), saveAcademyLesson })
    await press(/Lessons 1/)
    await press(/^L-1/)
    await press(t.academy.edit)
    fireEvent.input(screen.getByLabelText('Do *'), { target: { value: 'My words' } })
    view = viewOf({ lessons: [lessonOf({ id: 'lesson-1-r3', version: 'v3', text: 'Theirs', status: 'draft', runs: [] })] })
    await act(async () => fire())
    await press(t.academy.save)
    expect(saveAcademyLesson.mock.calls[0]!.slice(1, 3)).toEqual(['lesson-1-r3', 'v2'])
    expect(await screen.findByText(SAYS.changed)).toBeTruthy()
    expect((screen.getByLabelText('Do *') as HTMLTextAreaElement).value).toBe('My words')
    await press(t.academy.save)
    expect(saveAcademyLesson.mock.calls[1]![2]).toBe('v3')
  })

  it('an interrupted comparison can be cleaned up from the strip', async () => {
    const checkAcademyCleanup = vi.fn(async () => ({ ok: true as const, data: { view: viewOf(), result: null } }))
    await show({ readAcademy: reading(viewOf({ busy: { kind: 'interrupted' } })), checkAcademyCleanup })
    await press(t.academy.cleanUp)
    await statusSays(t.academy.cleaned)
    expect(screen.queryByText(t.academy.interrupted)).toBeNull()
  })
})

const LIVE: AcademyLive = { key: OTHER, realm: 'b', run: 'run-1', lesson: 'L-1', phase: 'lesson', pair: 2, pairs: 3, calls: 3, maxCalls: 6, startedAt: 0, maxMs: 60_000 }

describe('a comparison seen from elsewhere', () => {
  it('a comparison that ends elsewhere says so with the way there, and one that was stopped stays quiet', async () => {
    let state: Partial<AcademyRun> = {}
    const { workspace, tellAcademy } = await show({ readAcademy: async () => ({ ok: true, data: viewOf({ lessons: [lessonOf({ runs: [run(state)] })] }) }), listProjects: async () => ({ ok: true, data: [projectRow(KEY), projectRow(OTHER)] }) }, '#/home')
    await act(async () => tellAcademy(LIVE))
    await act(async () => tellAcademy(null))
    expect(await screen.findByText(t.academy.ended('b', 'Qualified'))).toBeTruthy()
    await press(t.academy.open)
    expect(window.location.hash).toBe('#/academy')
    expect(workspace.getState().selected).toBe(OTHER)
    state = { state: 'cancelled', outcome: null }
    await act(async () => void (await workspace.pick(KEY)))
    await act(async () => tellAcademy(LIVE))
    await act(async () => tellAcademy(null))
    // Long enough for the result to be read and a toast to show, had there been one.
    await act(() => new Promise(done => setTimeout(done, 50)))
    expect(screen.queryByText(t.academy.ended('b', 'Stopped'))).toBeNull()
  })
})
