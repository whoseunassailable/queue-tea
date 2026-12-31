import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { Task } from '../../types'
import { CALENDAR_HOUR_PX, CALENDAR_OPEN_HOUR, PLAN_CALENDAR_FOLDS_BELOW } from '../renderer/core/constants/constants'
import { openInMissionControl } from './mission'

// Plan's board fits its box: its columns fold to rails by the board's own
// width, Done first, then Sealed, then Review, so it never scrolls sideways,
// with a quest's details open or not. And the calendar's week fits 900 px,
// and its More… menu opens inside the window at every width.

const APP = join(__dirname, '..')
const KEY = 'gait-abc123'

let home: string
let app: ElectronApplication
let page: Page

const task = (over: Partial<Task> & { id: string; title: string }): Task =>
  ({
    state: 'queued',
    priority: 'mid',
    difficulty: { expected: 'medium', actual: null },
    messages: [],
    handoff: null,
    branch: null,
    baseBranch: null,
    startCommit: null,
    blockedBy: [],
    blockedReason: null,
    checkpoint: null,
    created: '2026-11-20T09:00:00Z',
    started: null,
    finished: null,
    minutesByDay: {},
    effort: { understandingMessages: 0, improvingMessages: 0, filesRead: 0, filesChanged: 0, linesAdded: 0, linesRemoved: 0, filesTouched: 0 },
    files: { read: [], changed: [] },
    parentIds: [],
    description: null,
    criteria: [],
    review: null,
    ...over,
  }) as Task

const TASKS = [
  task({ id: 'mana', title: 'Mana tracking overhaul', state: 'current', priority: 'high', branch: 'task/mana', started: '2026-12-05T08:20:00Z' }),
  task({ id: 'recipe', title: 'Recipe panel for helpers', state: 'current', priority: 'high', branch: 'task/recipe', started: '2026-12-04T13:00:00Z', review: { at: '2026-12-05T09:30:00Z', checked: null } } as Partial<Task> & { id: string; title: string }),
  task({ id: 'docs', title: 'Fix the documentation', priority: 'urgent' }),
  task({ id: 'pair', title: 'Insole pairing saga', priority: 'high' }),
  task({ id: 'scan', title: 'Scan for nearby insoles', parentIds: ['pair'], priority: 'high' }),
  task({ id: 'code', title: 'Pairing code screen', parentIds: ['pair'] }),
  task({ id: 'long', title: 'Waiting quest with a much longer name to see wrapping in rows and cards, past eighty', priority: 'urgent' }),
  task({ id: 'nospace', title: 'Averyveryverylongwordwithnospacesthatcouldpushacolumnwider', priority: 'low' }),
  task({ id: 'stuck', title: 'Analyse new recordings', blockedReason: 'waiting for the clinic' }),
  ...Array.from({ length: 6 }, (_, i) => task({ id: `won${i}`, title: `An old victory ${i + 1}`, state: 'done', finished: `2026-11-${String(10 + i).padStart(2, '0')}T14:00:00Z` })),
]

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-plan-board-'))
  const projects = join(home, '.queue-tea/projects')
  await mkdir(projects, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(join(projects, `${KEY}.json`), JSON.stringify({ version: 1, project: { name: 'Gait feedback', path: '/p/gait' }, docsLogPath: null, playNext: null, feature: null, tasks: TASKS, unassignedMinutesByDay: {} }))
  // An event in the week, so the week view draws rather than its empty state.
  const notes = join(home, '.queue-tea/notes', KEY)
  await mkdir(notes, { recursive: true })
  const today = new Date().toISOString().slice(0, 10)
  await writeFile(join(notes, 'Calendar.json'), JSON.stringify({ format: 1, events: [{ id: 'e-a', title: 'Clinic call', when: { kind: 'timed', start: `${today}T09:30`, end: `${today}T10:15`, zone: 'UTC' }, place: null, notes: null }] }))
  await openInMissionControl(home)
  app = await electron.launch({ args: [join(APP, 'out/main/main.js')], cwd: APP, env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage', TZ: 'UTC' } })
  page = await app.firstWindow()
  await page.getByRole('button', { name: /^Gait feedback/ }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

const sizeTo = async (width: number) => {
  await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 900), width)
  await page.waitForFunction(w => window.innerWidth === w, width)
}

// The board afresh: leaving Plan forgets which rails were opened.
const openBoard = async () => {
  await page.evaluate(() => {
    window.location.hash = '#/home'
  })
  await page.evaluate(() => {
    window.location.hash = '#/plan/board'
  })
  await expect(page.locator('.pl-board')).toBeVisible()
}

const rail = (status: string) => page.getByRole('button', { name: new RegExp(`^${status}, \\d+ quests?\\. Show the column$`) })
const shownRails = () => page.locator('.pl-board .pl-rail').evaluateAll(rails => rails.filter(r => (r as HTMLElement).offsetParent !== null).map(r => r.closest('.pl-col')!.getAttribute('data-status')))

// How many columns fold at a board width: none from 932 px, then one, two, three.
const foldsAt = (width: number) => (width >= 932 ? 0 : width >= 760 ? 1 : width >= 560 ? 2 : 3)

for (const width of [1440, 1100, 900, 760]) {
  for (const picked of [false, true]) {
    test(`at ${width} px${picked ? ' with a quest picked' : ''}, the board never scrolls sideways and folds by its own width`, async () => {
      await sizeTo(width)
      await openBoard()
      if (picked) {
        await page.locator('.pl-card-title').filter({ hasText: 'Mana tracking' }).click()
        await expect(page.locator('.ld-detail')).toContainText('Mana tracking overhaul')
      }

      const main = await page.locator('.main').evaluate(m => [m.scrollWidth, m.clientWidth])
      expect(main[0]).toBeLessThanOrEqual(main[1]!)
      // Narrowest, a picked quest's details are a page of their own and the board waits behind them.
      if (await page.locator('.pl-board').isVisible()) {
        const board = await page.locator('.pl-board').evaluate(b => [b.scrollWidth, b.clientWidth])
        expect(board[0]).toBeLessThanOrEqual(board[1]!)
        // Done folds first, then Sealed, then Review; the rails show in the board's order.
        const folding = ['done', 'blocked', 'review'].slice(0, foldsAt(board[1]!))
        expect(await shownRails()).toEqual(['blocked', 'review', 'done'].filter(s => folding.includes(s)))
      }
      if (picked) await page.keyboard.press('Escape')
    })
  }
}

test('at 900 px, a folded Sealed column that holds a sealed quest keeps the red edge, and Done does not', async () => {
  await sizeTo(900)
  await openBoard()

  const sealed = rail('Sealed')
  await expect(sealed).toBeVisible()
  await expect(sealed).toHaveAccessibleName('Sealed, 1 quest. Show the column')
  await expect(sealed).toHaveText('Sealed · 1')
  const looks = await sealed.evaluate(el => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--urg-t)'
    el.append(probe)
    const red = getComputedStyle(probe).color
    probe.remove()
    const done = document.querySelector('.pl-col.done .pl-rail')!

    return { red, color: getComputedStyle(el).color, shadow: getComputedStyle(el).boxShadow, done: getComputedStyle(done).boxShadow }
  })
  expect(looks.color).toBe(looks.red)
  expect(looks.shadow).toContain(looks.red)
  expect(looks.shadow).toContain('inset')
  expect(looks.done).toBe('none')
})

test('at 900 px, Enter on a rail opens its column with focus on its first card, and the least recently opened column folds instead', async () => {
  await sizeTo(900)
  await openBoard()
  expect(await shownRails()).toEqual(['blocked', 'done'])

  await rail('Done').focus()
  await page.keyboard.press('Enter')

  await expect(page.locator('.pl-col.done .pl-card-title').first()).toBeFocused()
  expect(await shownRails()).toEqual(['blocked', 'review'])
  // The heads fold with their columns, so each head sits over its column.
  const lined = await page.locator('.pl-board').evaluate(board => {
    const heads = [...board.querySelectorAll('.pl-col-head')].map(h => Math.round(h.getBoundingClientRect().left))
    const cols = [...board.querySelectorAll('.pl-lane .pl-col')].map(c => Math.round(c.getBoundingClientRect().left))

    return { heads, cols }
  })
  expect(lined.heads).toEqual(lined.cols)
  // A rail is a 44 px strip; the open columns share the rest.
  for (const status of ['blocked', 'review']) expect(Math.round((await page.locator(`.pl-col.${status}`).boundingBox())!.width)).toBe(44)

  // ← and → skip the rails between the open columns.
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.pl-col.active .pl-card-title').first()).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.pl-col.ready .pl-card-title').first()).toBeFocused()
})

test('at 1100 px, [ folds the focused column to its rail, and the rail it replaced opens', async () => {
  await sizeTo(1100)
  await openBoard()
  expect(await shownRails()).toEqual(['done'])

  await page.locator('.pl-col.review .pl-card-title').first().focus()
  await page.keyboard.press('[')

  await expect(rail('Review')).toBeFocused()
  expect(await shownRails()).toEqual(['review'])
  await page.keyboard.press(']')
  await expect(page.locator('.pl-col.review .pl-card-title').first()).toBeFocused()
  expect(await shownRails()).toEqual(['done'])
})

test('at 1440 px, every head is one row of the same height, and the WIP limit sits beside Swimlanes', async () => {
  await sizeTo(1440)
  await openBoard()

  const heights = await page.locator('.pl-col-head').evaluateAll(heads => heads.map(h => Math.round(h.getBoundingClientRect().height)))
  expect(new Set(heights).size).toBe(1)
  const wip = page.getByLabel('WIP limit', { exact: true })
  await expect(wip).toBeVisible()
  expect(await wip.evaluate(el => el.closest('.pl-col-head') === null && el.closest('.pl-board-tools') !== null)).toBe(true)
  const [lanes, limit] = [(await page.locator('.pl-lanes').boundingBox())!, (await page.locator('.pl-wip').boundingBox())!]
  expect(Math.abs(lanes.y + lanes.height / 2 - (limit.y + limit.height / 2))).toBeLessThan(4)
})

test('at 900 px, a card dropped on the Sealed rail goes to Sealed, as Move to… does', async () => {
  await sizeTo(900)
  await openBoard()

  await page.locator('.pl-card').filter({ hasText: 'Fix the documentation' }).dragTo(rail('Sealed'))

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Fix the documentation')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('at 900 px with swimlanes on, every lane folds the same columns', async () => {
  await sizeTo(900)
  await openBoard()
  await page.getByRole('button', { name: 'Saga', exact: true }).click()

  const byLane = await page.locator('.pl-lane').evaluateAll(lanes => lanes.map(lane => [...lane.querySelectorAll('.pl-rail')].filter(r => (r as HTMLElement).offsetParent !== null).map(r => r.closest('.pl-col')!.getAttribute('data-status'))))
  expect(byLane.length).toBeGreaterThan(1)
  for (const rails of byLane) expect(rails).toEqual(['blocked', 'done'])
})

test('at 900 px, the week has one-line day heads, opens on 08:00 with its label whole, and only its grid scrolls', async () => {
  await sizeTo(900)
  await page.evaluate(() => {
    window.location.hash = '#/plan/calendar'
  })
  await page.getByRole('button', { name: 'Week', exact: true }).first().click()
  const grid = page.locator('.cal-week-scroll')
  await expect(grid).toBeVisible()

  const heads = await page.locator('.cal-week-day').evaluateAll(days => days.map(d => ({ text: (d as HTMLElement).innerText.trim(), lines: Math.round(d.getBoundingClientRect().height / parseFloat(getComputedStyle(d).lineHeight || '16')) })))
  expect(heads).toHaveLength(7)
  for (const head of heads) expect(head.text).toMatch(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2}$/)
  expect(new Set(heads.map(h => h.lines)).size).toBe(1)

  const at = await grid.evaluate(g => {
    const label = [...g.querySelectorAll('.cal-hour')].find(h => h.textContent === '08:00')!

    return { top: g.scrollTop, label: label.getBoundingClientRect().top, grid: g.getBoundingClientRect().top }
  })
  expect(at.top).toBeLessThanOrEqual(CALENDAR_OPEN_HOUR * CALENDAR_HOUR_PX)
  expect(at.top).toBeGreaterThan((CALENDAR_OPEN_HOUR - 1) * CALENDAR_HOUR_PX)
  expect(at.label).toBeGreaterThanOrEqual(at.grid)

  // The grid ends at the window's bottom edge, so the page itself doesn't scroll.
  const main = await page.locator('.main').evaluate(m => [m.scrollHeight, m.clientHeight])
  expect(main[0]).toBeLessThanOrEqual(main[1]! + 1)
})

// Below 1,280 px Import and Export fold into More…, which sits at the header's
// right at 1100 px and at its left at 900 and 760. Its menu opened off the
// window there, with focus on an Import… nobody could see.
test('at 1440, 1100, 900 and 760 px, the calendar\'s More… menu opens whole inside the window, on top, with its focused item showing', async () => {
  const onTop = (name: string) =>
    page.getByRole('menuitem', { name }).evaluate(item => {
      const box = item.getBoundingClientRect()

      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('[role="menuitem"]') === item
    })
  for (const width of [1440, 1100, 900, 760]) {
    await sizeTo(width)
    await page.evaluate(() => {
      window.location.hash = '#/home'
    })
    await page.evaluate(() => {
      window.location.hash = '#/plan/calendar'
    })
    await expect(page.getByRole('button', { name: 'Today', exact: true })).toBeVisible()
    const more = page.getByRole('button', { name: 'More calendar actions: import or export' })
    if (width >= PLAN_CALENDAR_FOLDS_BELOW) {
      // Wide, there's no menu: Import and Export are buttons of their own.
      await expect(more).toHaveCount(0)
      for (const name of ['Import…', 'Export…']) await expect(page.getByRole('button', { name, exact: true }), `${width}`).toBeInViewport({ ratio: 1 })
      continue
    }

    await more.focus()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    const box = (await menu.boundingBox())!
    const view = await page.evaluate(() => [window.innerWidth, window.innerHeight])
    expect(box.x, `${width}`).toBeGreaterThanOrEqual(0)
    expect(box.y, `${width}`).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, `${width}`).toBeLessThanOrEqual(view[0]!)
    expect(box.y + box.height, `${width}`).toBeLessThanOrEqual(view[1]!)
    // It opens next to More, under it, not somewhere else in the window.
    const button = (await more.boundingBox())!
    expect(box.y, `${width}`).toBeGreaterThanOrEqual(button.y + button.height)
    expect(box.y - (button.y + button.height), `${width}`).toBeLessThanOrEqual(12)

    // Focus is on an item a person can see, and stays on one as ↓ moves it.
    for (const name of ['Import…', 'Export…']) {
      await expect(page.getByRole('menuitem', { name }), `${width}`).toBeFocused()
      await expect(page.getByRole('menuitem', { name }), `${width}`).toBeInViewport({ ratio: 1 })
      expect(await onTop(name), `${width} ${name}`).toBe(true)
      await page.keyboard.press('ArrowDown')
    }
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth <= document.scrollingElement!.clientWidth), `${width}`).toBe(true)
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(more).toBeFocused()
  }
})
