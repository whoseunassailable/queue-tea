// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChronicleView, EngineApi, ManaView, Reply } from '../../shared/engine_api'
import { formatMinutes } from '../core/domain/format'
import { createWorkspace } from '../features/workspace/state_management/workspace_store'
import { t } from '../l10n/en'
import { CHRONICLE, fakeEngine, GAME, HOARD, MANA, victoryLine } from '../test_support'
import { App } from './app'

const open = async (route: string, over: Partial<EngineApi> = {}) => {
  window.location.hash = `#${route}`
  const { engine, fire, tellHelpers } = fakeEngine(over)
  const workspace = createWorkspace(engine)
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })

  return { engine, workspace, fire, tellHelpers }
}

const press = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })))
const chronicle = (over: Partial<ChronicleView>): Reply<ChronicleView> => ({ ok: true, data: { ...CHRONICLE, ...over } })
const mana = (over: Partial<ManaView>): Reply<ManaView> => ({ ok: true, data: { ...MANA, ...over } })

afterEach(cleanup)

describe('finding the pages', () => {
  it('has a Chronicle tab and no Mana & time tab, nor any link to it', async () => {
    await open('/home')

    expect(screen.getByRole('link', { name: t.nav.chronicle }).getAttribute('href')).toBe('#/chronicle')
    expect(document.querySelector('a[href="#/mana"]')).toBeNull()
  })

  it('opens #/mana as the Chronicle, swapping the address in place', async () => {
    window.location.hash = '#/mana'
    const entries = window.history.length
    await open('/mana')

    expect(window.location.hash).toBe('#/chronicle')
    expect(window.history.length).toBe(entries)
    expect(await screen.findByRole('heading', { name: t.chronicle.title, level: 1 })).toBeTruthy()
    expect(await screen.findByRole('img', { name: t.mana.orbLabel(38) })).toBeTruthy()
  })

  it('turns a move to #/mana into the Chronicle without a second history entry', async () => {
    await open('/home')
    await act(() => void (window.location.hash = '#/mana'))
    const entries = window.history.length

    await waitFor(() => expect(window.location.hash).toBe('#/chronicle'))
    expect(window.history.length).toBe(entries)
    expect(await screen.findByRole('heading', { name: t.chronicle.title, level: 1 })).toBeTruthy()
  })

  it.each([['#/guild', '#/home'], ['#/guild/tea-cide', '#/tea-cide'], ['#/guild/academy', '#/academy']])('an old link to %s lands on %s', async (old, now) => {
    await open('/plan')
    await act(() => void (window.location.hash = old))
    await waitFor(() => expect(window.location.hash).toBe(now))
  })

  it('keeps Hoard in the sidebar, and no page for the helpers', async () => {
    await open('/home')

    expect(screen.queryByRole('link', { name: 'Guild Hall' })).toBeNull()
    expect(screen.getByRole('link', { name: t.nav.hoard }).getAttribute('href')).toBe('#/hoard')
  })

  it('numbers the tabs Home, Plan, Quests, Designs, Branches, Notes, Chronicle and Calendar, and leaves ⌘9 free', async () => {
    await open('/home')

    for (const [key, hash] of [['2', '#/plan'], ['3', '#/quests'], ['4', '#/designs'], ['5', '#/branches'], ['6', '#/notes'], ['7', '#/chronicle'], ['8', '#/calendar'], ['1', '#/home']]) {
      await act(() => void fireEvent.keyDown(document.body, { key, metaKey: true }))
      await waitFor(() => expect(window.location.hash).toBe(hash))
    }
    await act(() => void fireEvent.keyDown(document.body, { key: '9', metaKey: true }))
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(window.location.hash).toBe('#/home')
  })

  it('shows the tabs in that order', async () => {
    await open('/home')

    const tabs = within(screen.getByRole('navigation', { name: t.nav.sections })).getAllByRole('link')
    expect(tabs.map(link => link.textContent)).toEqual([t.nav.home, t.nav.plan, t.nav.quests, t.nav.designs, t.nav.branches, t.nav.notes, t.nav.chronicle, t.nav.calendar])
    expect(tabs.map(link => link.getAttribute('href'))).toEqual(['#/home', '#/plan', '#/quests', '#/designs', '#/branches', '#/notes', '#/chronicle', '#/calendar'])
  })

  it('puts the Designs tab right after Quests', async () => {
    await open('/home')

    const tabs = screen.getAllByRole('link').map(link => link.getAttribute('href'))
    expect(tabs.indexOf('#/designs')).toBe(tabs.indexOf('#/quests') + 1)
  })

  it('opens the app-wide pages with no realm picked', async () => {
    await open('/hoard', { listProjects: async () => ({ ok: true, data: [] }) })

    expect(await screen.findByRole('heading', { name: t.hoard.title })).toBeTruthy()
  })
})

describe('Chronicle', () => {
  // Every card titles itself the way the app's other panels do: a serif h2 in
  // a .sec-row, with any detail in its .sec-sub meta line, never a small
  // uppercase h3 of its own.
  it('titles every card with the shared panel title', async () => {
    await open('/chronicle')
    await screen.findByRole('heading', { name: t.mana.boss })
    await screen.findByText('Short branch names')
    await press(t.chronicle.open('Short branch names'))
    await screen.findByRole('region', { name: 'Short branch names' })

    const cards = [...document.querySelectorAll<HTMLElement>('main.chron .panel:not(.page-h)')]
    for (const card of cards) {
      const title = card.querySelector(':scope > .sec-row > h2')
      expect(title, card.className).not.toBeNull()
      expect(card.querySelector(':scope > h2, :scope > h3, :scope > .sec-row > h3')).toBeNull()
      const by = card.getAttribute('aria-labelledby')
      if (by !== null) expect(by).toBe(title!.id)
    }
    expect(cards.map(card => card.querySelector(':scope > .sec-row > h2')!.textContent)).toEqual([t.mana.orb, t.mana.today, t.mana.boss, t.chronicle.week(true), t.chronicle.wins(true), 'Short branch names'])
    expect(cards.map(card => card.querySelector(':scope > .sec-row > .sec-sub')?.textContent ?? null)).toEqual([t.mana.orbSub, 'Tue 27', null, null, null, null])
  })

  it('sums up the week', async () => {
    await open('/chronicle')

    await screen.findByText('Short branch names')
    const summary = document.querySelector('.summary') as HTMLElement
    expect(summary.textContent).toContain(t.chronicle.summary(1, '2h 11m'))
    expect(summary.textContent).toContain(t.chronicle.split('54m', '1h 17m'))
    expect(summary.textContent).toContain(t.chronicle.moved(0, 0, 1))
    expect(summary.textContent).toContain('+25 XP')
    expect(summary.textContent?.endsWith(` · ${t.chronicle.before('5h 0m', true)}`)).toBe(true)
  })

  it("calls an earlier week's comparison the week before, and names the week", async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ isThisWeek: false }) })

    expect(await screen.findByRole('heading', { name: t.chronicle.week(false) })).toBeTruthy()
    expect(document.querySelector('.summary')!.textContent).toContain(t.chronicle.before('5h 0m', false))
    expect(screen.getByRole('heading', { name: t.chronicle.wins(false) })).toBeTruthy()
  })

  it('steps weeks inside the week panel, not the header', async () => {
    await open('/chronicle')
    await screen.findByText('Short branch names')

    const header = document.querySelector('header.page-h') as HTMLElement
    expect(within(header).queryByRole('button', { name: t.chronicle.earlier })).toBeNull()
    const week = screen.getByRole('region', { name: t.chronicle.week(true) })
    expect(within(week).getByRole('button', { name: t.chronicle.earlier })).toBeTruthy()
    expect(within(week).getByText(t.weekRange('2026-10-19', '2026-10-25'))).toBeTruthy()
  })

  it("lists the week's time by quest, and elsewhere last", async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ byQuest: [{ title: 'Big', realm: 'a', minutes: 50 }, { title: 'Small', realm: 'a', minutes: 5 }] }) })

    const byQuest = await screen.findByRole('region', { name: t.chronicle.byQuest })
    expect([...byQuest.querySelectorAll('.bar-row > span:first-child')].map(el => el.textContent)).toEqual(['Big', 'Small', t.chronicle.elsewhereRow])
    // Only the time not on a quest has the chart's colour for it.
    expect([...byQuest.querySelectorAll('.track > span')].map(el => el.className)).toEqual(['', '', 'out'])
  })

  it('names the realm after each quest across all realms, so two of one title stay apart', async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ byQuest: [{ title: 'Fix', realm: 'a', minutes: 50 }, { title: 'Fix', realm: 'b', minutes: 5 }] }) })
    await screen.findByRole('region', { name: t.chronicle.byQuest })

    await press(t.chronicle.allRealms)

    await waitFor(() => {
      const rows = [...document.querySelectorAll('.chron-byq .bar-row > span:first-child')].map(el => el.textContent)
      expect(rows).toEqual([t.chronicle.questIn('Fix', 'a'), t.chronicle.questIn('Fix', 'b'), t.chronicle.elsewhereRow])
    })
  })

  it('says so once, in its summary, with no time in the week', async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ minutes: 0, onQuests: 0, elsewhere: 0, byQuest: [], victories: [], xp: 0, easier: 0, isThisWeek: true }) })

    expect(await screen.findByText(t.chronicle.noTimeSummary(true))).toBeTruthy()
    expect(screen.queryByRole('heading', { name: t.chronicle.byQuest })).toBeNull()
  })

  it('sums up a week with no time in one line, not a row of zeros', async () => {
    const none = { minutes: 0, onQuests: 0, elsewhere: 0, byQuest: [], victories: [], xp: 0, easier: 0 }
    const readChronicle = vi.fn(async () => chronicle({ ...none, isThisWeek: true }))
    await open('/chronicle', { readChronicle })

    await waitFor(() => expect(document.querySelector('.summary')?.textContent).toBe(t.chronicle.noTimeSummary(true)))
    readChronicle.mockResolvedValue(chronicle({ ...none, isThisWeek: false }))
    await press(t.chronicle.earlier)
    await waitFor(() => expect(document.querySelector('.summary')?.textContent).toBe(t.chronicle.noTimeSummary(false)))
  })

  it('reads this realm by default, and remembers All realms', async () => {
    const { engine } = await open('/chronicle')
    await waitFor(() => expect(engine.readChronicle).toHaveBeenCalledWith('a-000001', null))

    await press(t.chronicle.allRealms)

    await waitFor(() => expect(engine.readChronicle).toHaveBeenLastCalledWith(null, null))
    expect(engine.saveSettings).toHaveBeenCalledWith({ chronicleScope: 'all' })
  })

  it('goes back a week, and can\'t go past this one', async () => {
    const { engine } = await open('/chronicle')
    await screen.findByText('Short branch names')

    expect(screen.getByRole<HTMLButtonElement>('button', { name: t.chronicle.later }).disabled).toBe(true)
    await press(t.chronicle.earlier)

    await waitFor(() => expect(engine.readChronicle).toHaveBeenLastCalledWith('a-000001', '2026-10-12'))
  })

  it('shows a day when it is picked', async () => {
    await open('/chronicle')
    await screen.findByText('Short branch names')

    await press(/Thu/)

    expect(screen.getByText(t.chronicle.dayLine('Thu 22 Oct', '2h 11m', '54m', '1h 17m'))).toBeTruthy()
  })

  it('says a day had no time, rather than dividing by it', async () => {
    await open('/chronicle')
    await screen.findByText('Short branch names')

    await press(/Mon/)

    expect(screen.getByText(t.chronicle.dayEmpty('Mon 19 Oct'))).toBeTruthy()
  })

  it('marks which way a difficulty moved', async () => {
    await open('/chronicle')

    expect((await screen.findByText('Medium')).className).toBe('easier')
  })

  it('opens a row with what it took, and a follow-up', async () => {
    await open('/chronicle')
    await screen.findByText('Short branch names')

    await press(t.chronicle.open('Short branch names'))

    expect(screen.getByText(t.chronicle.lines(958, 799, 27))).toBeTruthy()
    expect(screen.getByText('c1fc035')).toBeTruthy()
    await press(t.chronicle.followUp)
    expect((within(screen.getByRole('dialog')).getByLabelText(`${t.form.title} *`) as HTMLInputElement).value).toBe(t.chronicle.followUpTitle('Short branch names'))
  })

  it('offers no follow-up for another realm\'s win', async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ victories: [victoryLine({ realmPath: '/p/elsewhere' })] }) })
    await screen.findByText('Short branch names')

    await press(t.chronicle.open('Short branch names'))

    expect(screen.queryByRole('button', { name: t.chronicle.followUp })).toBeNull()
  })

  it('says so with time but no victory yet', async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ victories: [], hasAny: false, xp: 0 }) })

    expect(await screen.findByText(t.chronicle.none)).toBeTruthy()
  })

  it('shows one full-width slot with nothing yet, pointing to the realms that have time', async () => {
    const { engine } = await open('/chronicle', { readChronicle: vi.fn(async () => chronicle({ victories: [], hasAny: false, hasTime: false, others: ['Field notes'] })) })

    expect(await screen.findByRole('heading', { name: t.chronicle.empty.realm })).toBeTruthy()
    expect(document.querySelector('.state-slot')!.textContent).toContain(t.chronicle.empty.others(['Field notes']))
    expect(screen.getByText(t.chronicle.empty.realmLine)).toBeTruthy()
    expect(document.querySelector('.summary')).toBeNull()
    expect(screen.queryByRole('heading', { name: t.chronicle.wins(true) })).toBeNull()
    expect(screen.getByRole('img', { name: t.mana.orbLabel(38) })).toBeTruthy()

    await press(t.chronicle.empty.seeAll)

    expect(engine.saveSettings).toHaveBeenCalledWith({ chronicleScope: 'all' })
  })

  it('offers no other realm when none has time', async () => {
    await open('/chronicle', { readChronicle: async () => chronicle({ victories: [], hasAny: false, hasTime: false, others: [] }) })

    await screen.findByRole('heading', { name: t.chronicle.empty.realm })
    expect(screen.queryByRole('button', { name: t.chronicle.empty.seeAll })).toBeNull()
    expect(document.querySelector('.state-hint')).toBeNull()
  })

  it('names two or more realms that have time', () => {
    expect(t.chronicle.empty.others(['a', 'b'])).toBe('a and b have time this week.')
    expect(t.chronicle.empty.others(['a', 'b', 'c'])).toBe('3 other realms have time this week.')
  })

  it('points to last week when this one is empty', async () => {
    const { engine } = await open('/chronicle', { readChronicle: vi.fn(async () => chronicle({ victories: [] })) })

    await screen.findByText(t.chronicle.noneThisWeek)
    await press(t.chronicle.lastWeek(2, formatMinutes(300)))

    await waitFor(() => expect(engine.readChronicle).toHaveBeenLastCalledWith('a-000001', '2026-10-12'))
  })

  it('names a broken realm it left out, with the way to it', async () => {
    const { workspace } = await open('/chronicle', { readChronicle: async () => chronicle({ unreadable: [{ key: 'b-000002', name: 'side' }] }) })

    expect(await screen.findByText(t.unreadable.leftOut(t.unreadable.line(['side']), 1), { exact: false })).toBeTruthy()
    await press(t.unreadable.open('side'))
    await waitFor(() => expect(workspace.getState().selected).toBe('b-000002'))
    expect(window.location.hash).toBe('#/home')
  })

  it('shows the failure with a way to try again', async () => {
    const readChronicle = vi.fn(async (): Promise<Reply<ChronicleView>> => ({ ok: false, error: { message: "Couldn't read the chronicle." } }))
    await open('/chronicle', { readChronicle })

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't read the chronicle.")
    readChronicle.mockResolvedValueOnce(chronicle({}))
    await press(t.failed.tryAgain)
    expect(await screen.findByText('Short branch names')).toBeTruthy()
  })

  it('keeps what it showed when a refresh fails, and says so', async () => {
    const readChronicle = vi.fn(async () => chronicle({}))
    const { fire } = await open('/chronicle', { readChronicle })
    await screen.findByText('Short branch names')

    readChronicle.mockResolvedValueOnce({ ok: false, error: { message: 'That read failed.' } })
    await act(async () => fire())

    expect(await screen.findByText('That read failed.')).toBeTruthy()
    expect(screen.getByText('Short branch names')).toBeTruthy()
  })

  it('reads again when a record changes', async () => {
    const { engine, fire } = await open('/chronicle')
    await screen.findByText('Short branch names')
    const before = vi.mocked(engine.readChronicle).mock.calls.length

    await act(async () => fire())

    await waitFor(() => expect(vi.mocked(engine.readChronicle).mock.calls.length).toBeGreaterThan(before))
  })
})

describe('Chronicle: right now', () => {
  it('shows what is left in the orb, under a title that says it covers every realm', async () => {
    await open('/chronicle')

    expect(await screen.findByRole('img', { name: t.mana.orbLabel(38) })).toBeTruthy()
    const card = screen.getByRole('region', { name: t.mana.orb })
    expect(within(card).getByText(t.mana.orbSub)).toBeTruthy()
    expect(t.mana.orbSub).toBe('All realms')
    expect(screen.getByText(t.mana.used(62))).toBeTruthy()
  })

  it('says the allowance is unknown with nothing reported', async () => {
    await open('/chronicle', { readMana: async () => mana({ allowance: null }) })

    expect(await screen.findByText(t.mana.unknown)).toBeTruthy()
    expect(screen.getByText(t.mana.unknownLine)).toBeTruthy()
    expect(screen.queryByRole('img', { name: /allowance left/ })).toBeNull()
  })

  it('reads an old figure as used, like a live one, and says in the note when it was seen', async () => {
    await open('/chronicle', { readMana: async () => mana({ allowance: { percent: 62, resetsAt: null, seenAt: new Date(2026, 9, 27, 15, 10).getTime(), isStale: true } }) })

    const figure = await screen.findByText('62% used')
    expect(figure.classList.contains('mana-used')).toBe(true)
    const seen = screen.getByText('Last seen at 15:10.')
    expect(seen.closest('.card-note')?.classList.contains('stale')).toBe(true)
    expect(figure.textContent).not.toMatch(/seen/i)
    expect(screen.getByText(t.mana.left)).toBeTruthy()
  })

  it('keeps the figure apart from when the allowance refills, which is its own line, and only while live', async () => {
    const resetsAt = new Date(2026, 9, 27, 18, 5).toISOString()
    await open('/chronicle', { readMana: async () => mana({ allowance: { ...MANA.allowance!, percent: 62, resetsAt } }) })

    const figure = await screen.findByText(t.mana.used(62))
    expect(figure.textContent).toBe('62% used')
    const refills = screen.getByText(t.mana.refills('18:05'))
    expect(refills.classList.contains('mana-refills')).toBe(true)
    expect(figure.contains(refills)).toBe(false)
  })

  it('leaves out the refill time when the reading is old', async () => {
    const resetsAt = new Date(2026, 9, 27, 18, 5).toISOString()
    await open('/chronicle', { readMana: async () => mana({ allowance: { percent: 62, resetsAt, seenAt: new Date(2026, 9, 27, 15, 10).getTime(), isStale: true } }) })

    expect(await screen.findByText('62% used')).toBeTruthy()
    expect(document.querySelector('.mana-refills')).toBeNull()
  })

  it('says where a live figure came from in the note', async () => {
    await open('/chronicle')

    const from = await screen.findByText(t.mana.from('17:48'))
    expect(from.closest('.card-note')?.classList.contains('stale')).toBe(false)
  })

  it('shows the rules with the session\'s own values', async () => {
    await open('/chronicle', { readMana: async () => mana({ options: { ...MANA.options, freshAtTokens: 50_000, handoffAtPercent: 80 } }) })

    expect(await screen.findByText(t.mana.rules('50,000', 80), { exact: false })).toBeTruthy()
  })

  it("splits today's time", async () => {
    await open('/chronicle')

    const today = await screen.findByRole('region', { name: t.mana.today })
    expect(within(today).getByText('Tue 27')).toBeTruthy()
    expect(within(today).getByText('2h 17m')).toBeTruthy()
    expect(within(today).getByText('19m')).toBeTruthy()
  })

  it('calls an urgent quest the boss, and gives its lines', async () => {
    await open('/chronicle')

    expect(await screen.findByRole('heading', { name: t.mana.boss })).toBeTruthy()
    expect(screen.getByText(t.mana.linesLine(812, 95, '1649ade'))).toBeTruthy()
  })

  it('names the realm on the quest in hand across all realms', async () => {
    await open('/chronicle')
    await screen.findByRole('heading', { name: t.mana.boss })

    await press(t.chronicle.allRealms)

    await waitFor(() => expect(within(screen.getByRole('region', { name: t.mana.boss })).getByText('a', { selector: '.sec-sub' })).toBeTruthy())
  })

    it('calls any other quest in hand the active one', async () => {
    await open('/chronicle', { readMana: async () => mana({ active: { ...MANA.active!, isBoss: false } }) })

    expect(await screen.findByRole('heading', { name: t.mana.active })).toBeTruthy()
  })

  it('leaves the quest out with none in hand', async () => {
    await open('/chronicle', { readMana: async () => mana({ active: null, lines: null }) })

    await screen.findByRole('heading', { name: t.mana.orb })
    expect(screen.queryByText(t.mana.messages)).toBeNull()
    expect(document.querySelector('.chron-now.two')).not.toBeNull()
  })

  it('leaves the lines out when they could not be measured', async () => {
    await open('/chronicle', { readMana: async () => mana({ lines: null }) })

    await screen.findByText(t.mana.messages)
    expect(screen.queryByText(t.mana.lines)).toBeNull()
  })

  it("reads today for this realm or for all of them, as the page's realms say", async () => {
    const { engine } = await open('/chronicle')
    await waitFor(() => expect(engine.readMana).toHaveBeenCalledWith('a-000001', 'realm'))

    await press(t.chronicle.allRealms)

    await waitFor(() => expect(engine.readMana).toHaveBeenLastCalledWith('a-000001', 'all'))
  })

  it('says it is reading while the week is already shown', async () => {
    await open('/chronicle', { readMana: () => new Promise(() => {}) })

    expect(await screen.findByText('Short branch names')).toBeTruthy()
    expect(screen.getByText(t.loading.mana)).toBeTruthy()
  })

  it("keeps the mana when this realm can't be read, and says its parts are missing", async () => {
    const readMana = vi.fn(async () => mana({ today: null, active: null, lines: null, realmFailed: "Couldn't read this realm." }))
    await open('/chronicle', { readMana })

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't read this realm.")
    expect(screen.getByRole('img', { name: t.mana.orbLabel(38) })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: t.mana.today })).toBeNull()
    readMana.mockResolvedValueOnce(mana({}))
    await press(t.failed.tryAgain)
    expect(await screen.findByRole('heading', { name: t.mana.boss })).toBeTruthy()
  })

    it('shows its own failure with a way to try again, and keeps the week', async () => {
    const readMana = vi.fn(async (): Promise<Reply<ManaView>> => ({ ok: false, error: { message: "Couldn't read your mana." } }))
    await open('/chronicle', { readMana })

    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't read your mana.")
    expect(await screen.findByText('Short branch names')).toBeTruthy()
    readMana.mockResolvedValueOnce(mana({}))
    await press(t.failed.tryAgain)
    expect(await screen.findByRole('img', { name: t.mana.orbLabel(38) })).toBeTruthy()
  })
})

describe('Hoard', () => {
  it('counts the gold by realm', async () => {
    await open('/hoard')

    expect(await screen.findByText(t.hoard.realm('queue-tea', 4))).toBeTruthy()
    expect(screen.getByText(t.hoard.goldCount(95))).toBeTruthy()
  })

  it('shows a realm with no victories at 0 gold', async () => {
    await open('/hoard', { readHoard: async () => ({ ok: true, data: { ...HOARD, realms: [{ key: 'c-000003', name: 'New realm', victories: 0, gold: 0 }] } }) })

    expect(await screen.findByText(t.hoard.goldCount(0))).toBeTruthy()
  })

  it('marks where the dragon is', async () => {
    await open('/hoard')

    await screen.findByText(t.hoard.title)
    expect(document.querySelector('.stage-i.done')?.textContent).toContain(t.hoard.stages.egg)
    expect(document.querySelector('.stage-i.now')?.textContent).toContain(t.hoard.here)
    expect(document.querySelectorAll('.stage-i.locked')).toHaveLength(3)
  })

  it('gives the XP each stage is reached at', async () => {
    await open('/hoard')

    expect(await screen.findByText(`${t.hoard.levels.young} · 1,000 XP`)).toBeTruthy()
    expect(screen.getByText(`${t.hoard.levels.elder} · 19,000 XP`)).toBeTruthy()
  })

  it('shows earned badges with a date and locked ones with progress', async () => {
    await open('/hoard', { readHoard: async () => ({ ok: true, data: { ...HOARD, game: { ...HOARD.game, badges: [{ id: 'firstFlame', need: 1, have: 1, earnedOn: '2026-10-20' }, { id: 'tenTales', need: 10, have: 5, earnedOn: null }] } } }) })

    expect(await screen.findByText(`${t.hoard.badgeLine.firstFlame()} · 20 Oct`)).toBeTruthy()
    expect(screen.getByText(t.hoard.badgeLine.tenTales(5, 10))).toBeTruthy()
    expect(screen.getByRole('img', { name: t.hoard.wayAlong(50) })).toBeTruthy()
    expect(screen.getByText(t.hoard.earned(1, 2))).toBeTruthy()
  })

  it('before the first victory, says how the hoard starts', async () => {
    await open('/hoard', { readHoard: async () => ({ ok: true, data: { ...HOARD, game: { ...GAME, victories: 0, gold: 0, xp: 0, level: 1, stage: 'egg', badges: [] }, realms: [] } }) })

    expect(await screen.findByText(t.hoard.noneYet)).toBeTruthy()
    expect(document.querySelector('.stage-i.now')?.textContent).toContain(t.hoard.stages.egg)
  })

  it("while a record can't be read, shows the totals as unknown, never a reset", async () => {
    const line = t.unreadable.line(['side'])
    const broken = { ...HOARD, game: { ...HOARD.game, gold: 0, victories: 0, level: 1, xp: 0, stage: 'egg' as const }, unreadable: [{ key: 'c-000003', name: 'side' }] }
    const { workspace } = await open('/hoard', { readHoard: async () => ({ ok: true, data: broken }) })

    expect(await screen.findByText(t.unreadable.totals(line, 1), { exact: false })).toBeTruthy()
    // "Unknown" stands in the figure's place, never a dash that reads as a rule.
    expect(document.querySelector('.gold-big.unknown')?.textContent).toBe(`${t.unreadable.hoardFigure} ${t.unreadable.hoardGold}`)
    // The realms that read keep their own gold; the broken one says so.
    expect(screen.getByText(t.hoard.goldCount(95))).toBeTruthy()
    expect(screen.getByText(t.unreadable.realmRow('side'))).toBeTruthy()
    // The dragon: no "you are here", no bar to the next level.
    expect(screen.getByText(t.unreadable.levelHead)).toBeTruthy()
    expect(document.querySelector('.stage-i.now, .stage-i.done')).toBeNull()
    // Every stage past the egg wears the locked look, so none reads as reached.
    expect([...document.querySelectorAll('.stage-i.locked')].map(li => li.querySelector('b')?.textContent)).toEqual(['Hatchling', 'Young', 'Adult', 'Elder'])
    expect(document.querySelector('.stage-i:not(.locked)')?.textContent).toContain(t.hoard.stages.egg)
    expect(screen.queryByText(t.hoard.toLevel(2))).toBeNull()
    expect(screen.queryByText(t.hoard.noneYet)).toBeNull()
    // Badges say what they ask, with no count.
    expect(screen.getByText(t.hoard.badgeNeed.firstFlame())).toBeTruthy()
    expect(screen.queryByText(t.hoard.earned(1, 1))).toBeNull()

    await press(t.unreadable.open('side'))
    await waitFor(() => expect(workspace.getState().selected).toBe('c-000003'))
    expect(window.location.hash).toBe('#/home')
  })
})
