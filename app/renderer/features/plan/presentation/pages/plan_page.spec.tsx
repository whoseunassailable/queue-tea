// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi, PlanChanged, ProjectView, Reply } from '../../../../../shared/engine_api'
import type { PlanChange } from '../../../../../shared/plan'
import { App } from '../../../../app/app'
import { t } from '../../../../l10n/en'
import { activeQuest, fakeEngine, projectView, quest } from '../../../../test_support'
import { createWorkspace } from '../../../workspace/state_management/workspace_store'
import { planQuest, planRealm, planView } from '../../test_fixtures'

const KEY = 'a-000001'
const p = t.plan
const ok = <T,>(data: T): Reply<T> => ({ ok: true, data })

// The realm as the Quests page reads it: the same quests the plan shows.
const VIEW: Partial<Extract<ProjectView, { kind: 'readable' }>> = {
  ready: [{ kind: 'quest', quest: quest({ id: 'invoice', title: 'Send invoices' }) }],
  sealed: [{ kind: 'quest', quest: quest({ id: 'remind', title: 'Payment reminders' }) }],
  activeQuests: [activeQuest({ id: 'login', title: 'Fix login' })],
  canStart: 1,
}

const open = async (hash: string, over: Partial<EngineApi> = {}) => {
  window.location.hash = hash
  const changePlan = vi.fn(async (key: string, _change: PlanChange) => ok<PlanChanged>({ view: projectView(key, VIEW), realm: planView(key).realms[0]!, undo: [] }))
  const { engine } = fakeEngine({ readProject: async key => ok(projectView(key, VIEW)), changePlan, ...over })
  const workspace = createWorkspace(engine)
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })
  // The header's meta is drawn only once the plan is read.
  await waitFor(() => expect(document.querySelector('header.page-h .page-h-meta')).not.toBeNull())

  return { engine, changePlan: (over.changePlan ?? changePlan) as typeof changePlan }
}

const rowOf = (title: string) => screen.getByRole('button', { name: p.row.open(title) }).closest('li') as HTMLElement

beforeEach(() => {
  window.innerWidth = 1280
  window.innerHeight = 900
})

afterEach(() => {
  cleanup()
  window.location.hash = ''
})

describe('a realm with nothing to plan', () => {
  const empty = planRealm(KEY, [])
  const other = planRealm('b-000002', [planQuest({ id: 'other', title: 'Other quest' })])

  it.each(['#/plan', '#/plan/board'])('offers a new quest at %s, with no filters over it', async route => {
    await open(route, { readPlan: async () => ok({ realms: [empty], unreadable: [] }) })

    const slot = screen.getByRole('heading', { name: p.emptyTitle }).closest('.state-slot') as HTMLElement
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.queryByRole('button', { name: p.showAllRealms })).toBeNull()
    const make = within(slot).getByRole('button', { name: t.actions.newQuest })
    expect(make.className).toContain('primary')
    await act(() => void fireEvent.click(make))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it("keeps a way to the other realms' quests", async () => {
    await open('#/plan', { readPlan: async () => ok({ realms: [empty, other], unreadable: [] }) })

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.showAllRealms })))

    expect(rowOf('Other quest')).toBeTruthy()
    expect(screen.getByRole('searchbox')).toBeTruthy()
  })

  it('offers a new quest under the filters when every quest is done', async () => {
    await open('#/plan', { readPlan: async () => ok({ realms: [planRealm(KEY, [planQuest({ id: 'won', status: 'done' })])], unreadable: [] }) })

    const slot = screen.getByRole('heading', { name: p.emptyTitle }).closest('.state-slot') as HTMLElement
    expect(within(slot).getByRole('button', { name: t.actions.newQuest }).className).toContain('primary')
    expect(screen.getByRole('searchbox')).toBeTruthy()
  })
})

describe('the backlog', () => {
  it('says nothing of effort points on a quest that has none', async () => {
    await open('#/plan', { readPlan: async () => ok({ realms: [planRealm(KEY, [planQuest({ id: 'one', title: 'Sized', points: 3 }), planQuest({ id: 'two', title: 'Unsized', points: null })])], unreadable: [] }) })

    expect(rowOf('Sized').querySelector('.pl-points')!.textContent).toBe(p.row.points(3))
    expect(rowOf('Unsized').querySelector('.pl-points')).toBeNull()
  })

  it('offers to save a view only once something is filtered', async () => {
    await open('#/plan')
    expect(screen.queryByRole('button', { name: p.views.save })).toBeNull()

    await act(() => void fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'invoice' } }))

    expect(screen.getByRole('button', { name: p.views.save })).toBeTruthy()
  })

  it('opens on ⌘2, nested saga, quest and child quest, with its effort points', async () => {
    window.location.hash = '#/home'
    const { engine } = fakeEngine({ readProject: async key => ok(projectView(key, VIEW)) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })

    await act(() => void fireEvent.keyDown(document.body, { key: '2', metaKey: true }))
    await waitFor(() => expect(window.location.hash).toBe('#/plan'))
    // The header draws its name before the plan is read, so wait for the summary.
    expect(await screen.findByText(p.summary(4, 1, 7, 2))).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: p.title })).toBeTruthy()
    expect(screen.getByRole('link', { name: t.nav.plan }).getAttribute('aria-current')).toBe('page')

    expect(rowOf('Billing saga').className).toContain('d0')
    expect(rowOf('Send invoices').className).toContain('d1')
    expect(rowOf('Invoice PDF').className).toContain('d2')
    expect(screen.queryByRole('button', { name: p.row.open('Write docs') })).toBeNull()
    expect(screen.getByText(p.summary(4, 1, 7, 2))).toBeTruthy()
    expect(within(rowOf('Payment reminders')).getByText(p.row.waitsFor('Send invoices'))).toBeTruthy()
  })

  it('names itself in its header, with the view switch, while the plan is still being read', async () => {
    window.location.hash = '#/plan'
    const { engine } = fakeEngine({ readProject: async key => ok(projectView(key, VIEW)), readPlan: () => new Promise(() => {}) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })
    expect(await screen.findByText(t.loading.plan)).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: p.title })).toBeTruthy()
    // The switch stays put as the plan loads, so going from Calendar to Backlog it doesn't blink out.
    const views = within(document.querySelector('header.page-h') as HTMLElement).getByRole('group', { name: p.modes })
    expect(within(views).getByRole('button', { name: p.switch.backlog }).getAttribute('aria-pressed')).toBe('true')
  })

  it('says All realms when every realm is in view, and keeps the view switch as its last action', async () => {
    await open('#/plan')

    const header = document.querySelector('header.page-h') as HTMLElement
    expect(header.querySelector('.page-h-meta')!.textContent).toBe(`${p.allRealms} · ${p.summary(4, 1, 7, 2)}`)
    const views = within(header).getByRole('group', { name: p.modes })
    expect(header.querySelector('.page-h-actions')!.lastElementChild).toBe(views)
    expect(within(views).getAllByRole('button').map(b => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      [p.switch.backlog, 'true'],
      [p.switch.board, 'false'],
    ])
    // New event belongs to the Calendar view alone.
    expect(within(header).queryByRole('button', { name: t.calendar.newEvent })).toBeNull()
  })

  it('names the realm it shows when the plan read more than one', async () => {
    const two = { realms: [...planView().realms, planRealm('b-000002', [planQuest({ id: 'other', points: 1 })])], unreadable: [] }
    await open('#/plan', { readPlan: vi.fn(async () => ok(two)) })

    expect(document.querySelector('header.page-h .page-h-meta')!.textContent).toBe(`a · ${p.summary(4, 1, 7, 2)}`)
  })

  it("names the realm it shows, not All realms, when a realm's record couldn't be read", async () => {
    await open('#/plan', { readPlan: vi.fn(async () => ok({ ...planView(), unreadable: [{ key: 'b-000002', name: 'side' }] })) })

    expect(document.querySelector('header.page-h .page-h-meta')!.textContent).toBe(`a · ${p.summary(4, 1, 7, 2)}`)
  })

  it('keeps the view switch when the plan could not be read, so the board is a press away', async () => {
    window.location.hash = '#/plan'
    const { engine } = fakeEngine({ readProject: async key => ok(projectView(key, VIEW)), readPlan: vi.fn(async () => ({ ok: false as const, error: { message: "Couldn't read your backlog." } })) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })

    expect(await screen.findByText("Couldn't read your backlog.")).toBeTruthy()
    await act(async () => void fireEvent.click(within(screen.getByRole('group', { name: p.modes })).getByRole('button', { name: p.switch.board })))
    await waitFor(() => expect(window.location.hash).toBe('#/plan/board'))
    expect(within(screen.getByRole('group', { name: p.modes })).getAllByRole('button').map(view => view.textContent)).toEqual([p.switch.backlog, p.switch.board])
  })

  it('names a broken realm it left out, with the way to it', async () => {
    window.location.hash = '#/plan'
    const { engine } = fakeEngine({ readProject: async key => ok(projectView(key, VIEW)), readPlan: vi.fn(async () => ok({ ...planView(), unreadable: [{ key: 'b-000002', name: 'side' }] })) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })

    const note = await screen.findByText(t.unreadable.leftOut(t.unreadable.line(['side']), 1), { exact: false })
    expect(note.closest('.panel')).not.toBeNull()
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: t.unreadable.open('side') })))
    await waitFor(() => expect(workspace.getState().selected).toBe('b-000002'))
  })

  it('filters by search and saves the view, which reopens as it was saved', async () => {
    const { engine } = await open('#/plan')
    const search = screen.getByRole('searchbox', { name: p.search })

    await act(() => void fireEvent.input(search, { target: { value: 'invoice' } }))
    expect(screen.queryByRole('button', { name: p.row.open('Payment reminders') })).toBeNull()

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.views.save })))
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.views.saveIt })))
    expect(screen.getByText(p.views.nameRequired)).toBeTruthy()
    await act(() => void fireEvent.input(screen.getByLabelText(/^View name/), { target: { value: 'Invoicing' } }))
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.views.saveIt })))
    await waitFor(() => expect(engine.saveSettings).toHaveBeenCalledWith({ planViews: [expect.objectContaining({ name: 'Invoicing', search: 'invoice' })] }))

    await act(() => void fireEvent.input(search, { target: { value: '' } }))
    expect(screen.getByRole('button', { name: p.row.open('Payment reminders') })).toBeTruthy()
    expect(screen.getByRole('button', { name: p.views.update })).toBeTruthy()

    const views = screen.getByRole('combobox', { name: p.views.open }) as HTMLSelectElement
    const id = [...views.options].find(o => o.text === 'Invoicing')!.value
    await act(() => void fireEvent.change(views, { target: { value: '' } }))
    await act(() => void fireEvent.change(views, { target: { value: id } }))
    expect((screen.getByRole('searchbox', { name: p.search }) as HTMLInputElement).value).toBe('invoice')
    expect(screen.queryByRole('button', { name: p.row.open('Payment reminders') })).toBeNull()
  })

  it('ranks with Alt and an arrow, among the quests beside it', async () => {
    const { changePlan } = await open('#/plan')

    await act(() => void fireEvent.keyDown(screen.getByRole('button', { name: p.row.drag('Payment reminders') }), { key: 'ArrowDown', altKey: true }))

    // Past Fix login: the victory after it stays last.
    await waitFor(() => expect(changePlan).toHaveBeenCalledWith(KEY, { kind: 'rank', id: 'remind', before: 'docs' }))
  })

  it('changes the picked quests together, and asks before archiving them', async () => {
    const { changePlan } = await open('#/plan')

    await act(() => void fireEvent.click(screen.getByRole('checkbox', { name: p.row.pick('Payment reminders') })))
    await act(() => void fireEvent.click(screen.getByRole('checkbox', { name: p.row.pick('Fix login') })))
    const bar = screen.getByRole('region', { name: p.bulk.label })
    expect(within(bar).getByText(p.bulk.picked(2, 'a'))).toBeTruthy()

    await act(() => void fireEvent.change(within(bar).getByLabelText(p.bulk.priority), { target: { value: 'high' } }))
    await waitFor(() => expect(changePlan).toHaveBeenCalledWith(KEY, { kind: 'bulk', ids: ['remind', 'login'], op: { kind: 'priority', priority: 'high' } }))

    await act(() => void fireEvent.click(within(bar).getByRole('button', { name: p.bulk.archive })))
    const dialog = screen.getByRole('dialog', { name: p.bulk.archiveTitle(2) })
    expect(changePlan).not.toHaveBeenCalledWith(KEY, expect.objectContaining({ op: { kind: 'archive' } }))
    await act(() => void fireEvent.click(within(dialog).getByRole('button', { name: p.bulk.archiveYes })))
    await waitFor(() => expect(changePlan).toHaveBeenCalledWith(KEY, { kind: 'bulk', ids: ['remind', 'login'], op: { kind: 'archive' } }))
  })

  it('adds a child quest, checking its title first', async () => {
    const { changePlan } = await open('#/plan')

    await act(() => void fireEvent.click(within(rowOf('Send invoices')).getByRole('button', { name: p.child.add })))
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.child.addIt })))
    expect(screen.getByText(p.child.required)).toBeTruthy()
    expect(changePlan).not.toHaveBeenCalled()

    await act(() => void fireEvent.input(screen.getByLabelText(/^Child quest title/), { target: { value: 'Reminder emails' } }))
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.child.addIt })))
    await waitFor(() => expect(changePlan).toHaveBeenCalledWith(KEY, { kind: 'childQuest', parentId: 'invoice', title: 'Reminder emails' }))
  })

  it('sizes a quest in its pane, and shows what it waits for', async () => {
    const { changePlan } = await open('#/plan')

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.row.open('Payment reminders') })))
    const pane = screen.getByRole('complementary', { name: p.pane.label })
    expect(within(pane).getByRole('button', { name: p.pane.inspect('Send invoices') }).closest('li')?.textContent).toContain(p.link.dependsOn)

    await act(() => void fireEvent.click(within(pane).getByRole('button', { name: '3' })))
    await waitFor(() => expect(changePlan).toHaveBeenCalledWith(KEY, { kind: 'bulk', ids: ['remind'], op: { kind: 'points', points: 3 } }))

    const tag = within(pane).getByLabelText(p.pane.addTag)
    await act(() => void fireEvent.input(tag, { target: { value: 'not a tag!' } }))
    await act(() => void fireEvent.blur(tag))
    expect(within(pane).getByText(p.pane.tagError)).toBeTruthy()

    await act(() => void fireEvent.click(within(pane).getByRole('button', { name: p.pane.addLink })))
    expect(within(pane).getByText(p.pane.linkRequired)).toBeTruthy()

    await act(() => void fireEvent.click(within(pane).getByRole('button', { name: p.pane.inspect('Send invoices') })))
    expect(within(screen.getByRole('complementary', { name: p.pane.label })).getByRole('heading', { name: 'Send invoices' })).toBeTruthy()
  })

  it('closes the plan with Close or Esc, and gives the focus back to the quest’s row', async () => {
    window.innerWidth = 1440
    await open('#/plan')
    const opener = () => screen.getByRole('button', { name: p.row.open('Payment reminders') })

    await act(() => void fireEvent.click(opener()))
    await act(() => void fireEvent.click(within(screen.getByRole('complementary', { name: p.pane.label })).getByRole('button', { name: p.pane.close })))
    expect(screen.queryByRole('complementary', { name: p.pane.label })).toBeNull()
    expect(document.activeElement).toBe(opener())

    await act(() => void fireEvent.click(opener()))
    expect(screen.getByRole('complementary', { name: p.pane.label })).toBeTruthy()
    await act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(screen.queryByRole('complementary', { name: p.pane.label })).toBeNull()
    expect(document.activeElement).toBe(opener())
  })

  it('narrowest, opens the plan as a page of its own, and Back returns to the backlog', async () => {
    window.innerWidth = 800
    await open('#/plan')

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.row.open('Payment reminders') })))
    expect(screen.getByRole('complementary', { name: p.pane.label })).toBeTruthy()
    expect(screen.queryByRole('button', { name: p.row.open('Send invoices') })).toBeNull()
    // The page's Back closes it, so the plan has no Close of its own.
    expect(screen.queryByRole('button', { name: p.pane.close })).toBeNull()

    await act(() => void fireEvent.click(screen.getByRole('button', { name: t.narrow.backTo('Plan') })))
    expect(screen.queryByRole('complementary', { name: p.pane.label })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: p.row.open('Payment reminders') }))
  })

  it('leaves a plan opened in the backlog behind when the board opens', async () => {
    window.innerWidth = 1440
    await open('#/plan')

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.row.open('Payment reminders') })))
    expect(screen.getByRole('complementary', { name: p.pane.label })).toBeTruthy()
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.switch.board })))

    await screen.findByRole('group', { name: p.lanes.label })
    expect(screen.queryByRole('complementary', { name: p.pane.label })).toBeNull()
  })

  it('says why the record refused a change, in the words it came with', async () => {
    const changePlan = vi.fn(async () => ({ ok: false as const, error: { message: 'Payment reminders can’t be filed under itself.' } }))
    await open('#/plan', { changePlan })

    await act(() => void fireEvent.keyDown(screen.getByRole('button', { name: p.row.drag('Payment reminders') }), { key: 'ArrowDown', altKey: true }))

    expect(await screen.findByText('Payment reminders can’t be filed under itself.')).toBeTruthy()
  })
})

describe('the quest count', () => {
  it('is the same on the backlog and the board, with the saga counted apart', async () => {
    await open('#/plan')
    const meta = () => document.querySelector('header.page-h .page-h-meta [role=status]')!.textContent!
    const backlog = meta()
    expect(backlog).toBe(p.summary(4, 1, 7, 2))
    expect(backlog.endsWith(' · 1 saga')).toBe(true)

    await act(() => void fireEvent.click(within(screen.getByRole('group', { name: p.modes })).getByRole('button', { name: p.switch.board })))
    await waitFor(() => expect(meta()).toBe(p.boardSummary(4, 1)))
    expect(backlog.split(' · ')[0]).toBe(meta().split(' · ')[0])
  })
})

describe('the quest board', () => {
  it('shows the backlog’s statuses as columns, on the Plan tab', async () => {
    await open('#/plan/board')

    expect(screen.getByRole('link', { name: t.nav.plan }).getAttribute('aria-current')).toBe('page')
    // The board counts the quests still open and the ones in play; Done is a column, not a count.
    expect(document.querySelector('header.page-h .page-h-meta')!.textContent).toBe(`${p.allRealms} · ${p.boardSummary(4, 1)}`)
    expect(within(screen.getByRole('group', { name: p.modes })).getByRole('button', { name: p.switch.board }).getAttribute('aria-pressed')).toBe('true')
    expect(within(screen.getByRole('group', { name: p.column(p.status.ready, 2) })).getByRole('button', { name: p.row.open('Send invoices') })).toBeTruthy()
    expect(within(screen.getByRole('group', { name: p.column(p.status.blocked, 1) })).getByRole('button', { name: p.pane.inspect('Send invoices') })).toBeTruthy()
    expect(screen.getByRole('group', { name: p.column(p.status.active, 1) })).toBeTruthy()
    expect(screen.getByRole('group', { name: p.column(p.status.done, 1) })).toBeTruthy()

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.lanes.saga })))
    expect(screen.getByRole('region', { name: 'Billing saga' })).toBeTruthy()
    expect(screen.getByRole('region', { name: p.noSaga })).toBeTruthy()
  })

  it('refuses a move with what to do, and holds Active to its WIP limit', async () => {
    const { engine } = await open('#/plan/board')

    await act(() => void fireEvent.change(screen.getByLabelText(p.moveTo('Payment reminders')), { target: { value: 'ready' } }))
    expect(await screen.findByText(p.refuse.stillWaits('Payment reminders', 'Send invoices'))).toBeTruthy()

    await act(() => void fireEvent.change(screen.getByLabelText(p.wip), { target: { value: '1' } }))
    await waitFor(() => expect(engine.saveSettings).toHaveBeenCalledWith({ wipLimits: { [KEY]: 1 } }))
    expect(screen.getByText(p.wipOf(1, 1))).toBeTruthy()

    await act(() => void fireEvent.change(screen.getByLabelText(p.moveTo('Send invoices')), { target: { value: 'active' } }))
    expect(await screen.findByText(p.refuse.wip(1))).toBeTruthy()
    expect(engine.startQuest).not.toHaveBeenCalled()
  })

  it('names the quest on the move menu for a screen reader, and shows a short Move to… on the card', async () => {
    await open('#/plan/board')

    const select = screen.getByLabelText(p.moveTo('Send invoices')) as HTMLSelectElement
    expect(select.options[0]?.textContent).toBe(p.moveShort)
  })

  it('keeps each head to its name and count, with the WIP limit in the tools row beside Swimlanes', async () => {
    await open('#/plan/board')

    const wip = screen.getByLabelText(p.wip)
    expect(wip.closest('.pl-col-head')).toBeNull()
    expect(wip.closest('.pl-tools-row')).not.toBeNull()
    expect(screen.getByRole('group', { name: p.lanes.label }).nextElementSibling).toBe(wip.closest('.pl-wip'))
  })

  it.each([['narrow', 1_100, 900], ['low', 1_280, 700]])('in a %s window, keeps the swimlanes, the WIP limit and the saved views with the filters', async (_, width, height) => {
    window.innerWidth = width
    window.innerHeight = height
    await open('#/plan/board')

    expect(screen.queryByRole('group', { name: p.lanes.label })).toBeNull()
    expect(screen.queryByRole('combobox', { name: p.views.open })).toBeNull()
    await act(() => void fireEvent.click(screen.getByRole('button', { name: t.filters.buttonLabel(0) })))
    const lanes = screen.getByRole('group', { name: p.lanes.label })
    expect(screen.getByRole('combobox', { name: p.views.open })).toBeTruthy()
    await act(() => void fireEvent.click(within(lanes).getByRole('button', { name: p.lanes.priority })))
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.views.save })))
    expect(screen.getByLabelText(new RegExp(p.views.name))).toBeTruthy()
  })

  it('opens the filters over the list: a press in them keeps them, Esc closes only them and not the open plan, and a press on the list closes them too', async () => {
    await open('#/plan/board')
    const button = () => screen.getByRole('button', { name: t.filters.buttonLabel(0) })
    const isOpen = () => button().getAttribute('aria-expanded') === 'true'
    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.row.open('Send invoices') })))

    await act(() => void fireEvent.click(button()))
    const tick = document.querySelector<HTMLInputElement>('.pl-filters input')!
    await act(() => void fireEvent.mouseDown(tick))
    expect(isOpen()).toBe(true)
    await act(() => void fireEvent.keyDown(button(), { key: 'Escape' }))
    expect(isOpen()).toBe(false)
    expect(document.querySelector('.ld-detail')).not.toBeNull()

    await act(() => void fireEvent.click(button()))
    await act(() => void fireEvent.mouseDown(document.querySelector('.pl-board')!))
    expect(isOpen()).toBe(false)
  })

  it('opens Done in place, shows every match of a search, and keeps Done as it was left while you look at another page', async () => {
    const done = Array.from({ length: 15 }, (_, at) => planQuest({ id: `d-${at + 1}`, title: `Won ${at + 1}`, status: 'done', order: at }))
    await open('#/plan/board', { readPlan: async () => ok({ realms: [planRealm(KEY, done)], unreadable: [] }) })
    const won = () => document.querySelectorAll('.pl-col.done .pl-card').length
    const search = (value: string) => act(() => void fireEvent.input(screen.getByRole('searchbox'), { target: { value } }))
    const go = (hash: string) => act(async () => {
      window.location.hash = hash
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(won()).toBe(12)

    await search('won')
    expect(won()).toBe(15)
    await search('')
    expect(won()).toBe(12)

    await act(() => void fireEvent.click(screen.getByRole('button', { name: t.few.allOf(15, p.doneQuests) })))
    expect(won()).toBe(15)
    await go('#/library')
    await waitFor(() => expect(document.querySelector('.pl')).toBeNull())
    await go('#/plan/board')
    await waitFor(() => expect(won()).toBe(15))
  })

  it('gives each foldable column a named rail that opens it and folds the least recently opened one instead', async () => {
    await open('#/plan/board')
    const foldOf = (status: string) => [...document.querySelector(`.pl-col.${status}`)!.classList].find(c => c.startsWith('fold-'))

    // Done folds first, then Sealed, then Review; Ready and Active never.
    expect([foldOf('done'), foldOf('blocked'), foldOf('review'), foldOf('ready'), foldOf('active')]).toEqual(['fold-1', 'fold-2', 'fold-3', undefined, undefined])
    // A Sealed rail that holds a quest keeps the sealed red edge.
    const sealed = screen.getByRole('button', { name: p.rail.label(p.status.blocked, 1) })
    expect(sealed.classList.contains('alert')).toBe(true)
    expect(screen.getByRole('button', { name: p.rail.label(p.status.review, 0) }).classList.contains('alert')).toBe(false)

    await act(() => void fireEvent.click(screen.getByRole('button', { name: p.rail.label(p.status.done, 1) })))
    expect([foldOf('blocked'), foldOf('review'), foldOf('done')]).toEqual(['fold-1', 'fold-2', 'fold-3'])
  })

  it('seals a quest through the same dialog the Quests page uses', async () => {
    await open('#/plan/board')

    await act(() => void fireEvent.change(screen.getByLabelText(p.moveTo('Send invoices')), { target: { value: 'blocked' } }))

    expect(await screen.findByRole('dialog')).toBeTruthy()
  })
})
