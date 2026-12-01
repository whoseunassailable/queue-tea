// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi, Recipe, TasteShot } from '../../../../shared/engine_api'
import type { HelperNote, HelperReport } from '../../../../../types'
import { t } from '../../../l10n/en'
import { fakeEngine } from '../../../test_support'
import { useNotesAsks } from '../../notes/presentation/state_management/notes_asks'
import type { NotesAsk } from '../../notes/presentation/state_management/notes_asks'
import { childNote, shotFor, tasteLines, tasteRows } from '../domain/taste_view'
import { TastePanel } from './widgets/taste_panel'

const AT = '2026-12-01T12:00:00-06:00'
const KEY = 'realm-1'
const QUEST = 'q-1'

const recipe = (report: HelperReport | null, route: 'runs' | 'notNeeded' | 'off' = 'runs'): Recipe => ({
  phase: 'active',
  stages: [],
  goal: null,
  steps: [],
  doneWhen: [],
  attention: [],
  profile: null,
  checks: [],
  notes: [],
  written: null,
  helpers: [{ helper: 'tea-cide', route, runs: report === null ? 0 : 1, failed: 0, report }],
})

const report = (notes: HelperNote[], round = 1): HelperReport => ({ state: 'reported', at: AT, round, notes })
const HIGH: HelperNote = { kind: 'recommendation', text: 'Save hides below the fold at 900 px.', severity: 'high' }
const LOW: HelperNote = { kind: 'finding', text: 'The pager reads as a link.', severity: 'low' }
const FIXED: HelperNote = { kind: 'recommendation', text: 'The title was cut off.', severity: 'medium', isFixed: true }
const SHOTS: TasteShot[] = [
  { name: 'quests-1440.png', width: 1440, src: 'data:image/png;base64,AA==' },
  { name: 'quests-900.png', width: 900, src: 'data:image/png;base64,AA==' },
]

const show = async (shown: Recipe, over: Partial<EngineApi> = {}) => {
  const { engine } = fakeEngine({ readTasteShots: vi.fn(async () => ({ ok: true as const, data: SHOTS })), ...over })
  const onChanged = vi.fn()
  await act(async () => {
    render(<TastePanel engine={engine} realm={KEY} questId={QUEST} questTitle="Tea-cide on a quest" recipe={shown} onChanged={onChanged} />)
  })

  return { engine, onChanged }
}

const panel = () => screen.getByRole('region', { name: t.taste.label })
const sheet = () => screen.getByRole('dialog', { name: t.taste.sheet.title })
const key = (k: string) => act(() => void fireEvent.keyDown(window, { key: k }))

afterEach(() => {
  cleanup()
  window.location.hash = ''
})

describe("Tea-cide's view of a quest", () => {
  it('puts open findings first, worst first, and folds the fixed ones', () => {
    const { open, fixed } = tasteRows(report([LOW, FIXED, HIGH]))

    expect(open.map(r => r.note.text)).toEqual([HIGH.text, LOW.text])
    expect(fixed.map(r => r.note.text)).toEqual([FIXED.text])
  })

  it('starts a Medium-or-higher finding as Fix here and leaves a small one undecided', () => {
    const { open } = tasteRows(report([HIGH, LOW]))

    expect(open.map(r => [r.choice, r.isDefault])).toEqual([['fix', true], [null, false]])
    expect(tasteLines(report([HIGH, LOW])).tag).toEqual({ text: t.taste.tag.toDecide(1), tone: 'decide' })
  })

  it('says where it sits in the order', () => {
    expect(tasteLines(null).meta).toBe(`${t.taste.meta.mockups} · ${t.taste.short.none}`)
    expect(tasteLines(report([HIGH], 0)).meta).toBe(`${t.taste.meta.mockups} · ${t.taste.short.mockups}`)
    expect(tasteLines(report([HIGH], 1)).meta).toBe('Taste-test the screens · round 1 of 3 · Claude fixes next')
    expect(tasteLines(report([LOW], 2)).meta).toBe(`Taste-test the screens · round 2 of 3 · ${t.taste.short.settled}`)
  })

  it('opens a finding on the screenshot it names', () => {
    expect(shotFor('At 900 px the chips wrap.', SHOTS)).toBe(1)
    expect(shotFor('At 1440px the pane is wide.', SHOTS)).toBe(0)
    expect(shotFor('The title is cut off.', SHOTS)).toBe(0)
  })

  it('drafts a child quest note with the finding as one unticked line', () => {
    const [row] = tasteRows(report([HIGH], 2)).open
    const note = childNote('Tea-cide on a quest', row!, 2)

    expect(note.title).toBe(`Tea-cide: ${HIGH.text}`)
    expect(note.body).toContain('“Tea-cide on a quest”, round 2 of its taste-test')
    expect(note.body.match(/^- \[ \]/gm)).toHaveLength(1)
    expect(note.body).toContain('Severity: High')
  })
})

describe("Tea-cide's panel on a quest", () => {
  it('stays away when Tea-cide is off and has nothing to say', async () => {
    await show(recipe(null, 'off'))

    expect(screen.queryByRole('region', { name: t.taste.label })).toBeNull()
  })

  it('says it is waiting when it is on the route but has not run', async () => {
    await show(recipe(null))

    expect(within(panel()).getByText(t.taste.bubble.waiting)).toBeTruthy()
    expect(within(panel()).getByText(t.taste.next.waiting)).toBeTruthy()
  })

  it("shows the round's screenshots, open findings and the folded fixed ones", async () => {
    const { engine } = await show(recipe(report([LOW, FIXED, HIGH])))

    expect(engine.readTasteShots).toHaveBeenCalledWith(KEY, QUEST, 1)
    expect(within(panel()).getByText('Taste-test the screens · round 1 of 3 · Claude fixes next')).toBeTruthy()
    expect(await within(panel()).findAllByRole('img')).toHaveLength(2)
    const rows = within(within(panel()).getByRole('list', { name: t.taste.findingsLabel })).getAllByRole('button')
    expect(rows.map(r => r.textContent)).toEqual([`${t.taste.severity.high}${HIGH.text}${t.taste.decided.fix}›`, `${t.taste.severity.low}${LOW.text}${t.taste.undecided}›`])
    expect(within(panel()).getByText(t.taste.fixed(1))).toBeTruthy()
    expect(within(panel()).getByText(t.taste.tag.toDecide(1))).toBeTruthy()
  })

  it('says it is settled and that Tea-DD verifies next', async () => {
    await show(recipe(report([{ ...HIGH, isFixed: true }, LOW], 2)))

    expect(within(panel()).getByText(t.taste.next.settled)).toBeTruthy()
    expect(within(panel()).getByText(t.taste.bubble.settled)).toBeTruthy()
  })

  it('marks what is still there and what is new from round 2', async () => {
    await show(recipe(report([{ ...HIGH, isFixed: false }, LOW], 2)))

    expect(within(panel()).getByText(`${t.taste.since.still} ·`)).toBeTruthy()
    expect(within(panel()).getByText(`${t.taste.since.fresh} ·`)).toBeTruthy()
  })
})

describe("Tea-cide's review sheet", () => {
  it('opens on the screenshot and the first finding, with the suggested choice marked', async () => {
    await show(recipe(report([LOW, HIGH])))
    act(() => void fireEvent.click(within(panel()).getByRole('button', { name: t.taste.review })))

    expect(within(sheet()).getByText(t.taste.sheet.counter(1, 2))).toBeTruthy()
    expect(within(sheet()).getByRole('heading', { name: HIGH.text })).toBeTruthy()
    expect(within(sheet()).getByText(t.taste.byDefault)).toBeTruthy()
    expect(await within(sheet()).findByRole('figure')).toBeTruthy()
    // Every choice is a button; the one that holds, Fix here by default, is filled.
    const fix = within(sheet()).getByRole('button', { name: t.taste.decided.fix })
    expect(fix.className).toBe('btn go tq-suggested')
    expect(within(sheet()).getByRole('button', { name: t.taste.decided.skip }).className).toBe('btn')
  })

  it('saves a choice by its key and moves on; U undoes it; Esc closes', async () => {
    const { engine, onChanged } = await show(recipe(report([HIGH, LOW])))
    act(() => void fireEvent.click(within(panel()).getByRole('button', { name: t.taste.review })))
    await key('n')

    await waitFor(() => expect(engine.decideTaste).toHaveBeenCalledWith(KEY, QUEST, 0, 'skip'))
    await waitFor(() => expect(within(sheet()).getByText(t.taste.sheet.counter(2, 2))).toBeTruthy())
    expect(onChanged).toHaveBeenCalled()
    await key('ArrowUp')
    expect(within(sheet()).getByText(`${t.taste.sheet.chosen}: ${t.taste.decided.skip}`)).toBeTruthy()
    await key('u')
    await waitFor(() => expect(engine.decideTaste).toHaveBeenLastCalledWith(KEY, QUEST, 0, null))
    await key('Escape')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('says when a choice is not saved', async () => {
    await show(recipe(report([HIGH])), { decideTaste: vi.fn(async () => ({ ok: false as const, error: { code: 'io', message: 'the record is busy' } })) as never })
    act(() => void fireEvent.click(within(panel()).getByRole('button', { name: t.taste.review })))
    await key('l')

    await waitFor(() => expect(within(sheet()).getByRole('alert').textContent).toBe(t.taste.sheet.notSaved('the record is busy')))
  })

  it("makes a child quest: a note for BrewQuest's review, nothing filed", async () => {
    const asks: NotesAsk[] = []
    const Listener = () => {
      useNotesAsks(ask => asks.push(ask))
      return null
    }
    render(<Listener />)
    const { engine } = await show(recipe(report([HIGH])))
    act(() => void fireEvent.click(within(panel()).getByRole('button', { name: t.taste.review })))
    act(() => void fireEvent.click(within(sheet()).getByRole('button', { name: t.taste.decided.child })))

    await waitFor(() => expect(engine.decideTaste).toHaveBeenCalledWith(KEY, QUEST, 0, 'child'))
    expect(engine.createNote).toHaveBeenCalledWith(KEY, expect.objectContaining({ folder: t.taste.name, type: 'feature', title: `Tea-cide: ${HIGH.text}` }))
    expect(asks).toEqual([{ kind: 'brew', id: 'n-00000001' }])
    expect(window.location.hash).toBe('#/notes')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
