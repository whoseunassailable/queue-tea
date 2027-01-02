import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord, Task } from '../../types'
import { makeTask } from '../main/features/tasks/api/fixtures'

// A realm with more of everything than a window holds: what shows first, what
// opens the rest, and where a page is after you leave it and come back. Its
// home is a folder of its own, and nothing in it starts Claude Code or Codex.
const APP = join(__dirname, '..')
const KEY = 'demo-abc123'
const SHOTS = process.env.QUEUE_TEA_SHOTS
const ACTIVE = 15
const WAITING = 34

let home: string
let app: ElectronApplication
let page: Page

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, encoding: 'utf8' })
const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `long-${name}.png`) })
}
const resize = async (width: number, height: number) => {
  await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size.width, size.height), { width, height })
  await page.waitForFunction(size => window.innerWidth === size.width && window.innerHeight === size.height, { width, height })
}
const many = (count: number, make: (i: number) => Task) => Array.from({ length: count }, (_, i) => make(i))
const LINE = 'A longer line that says what this is for, so the text takes more than one line of the pane. '
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-long-')))
  const folder = join(home, 'demo')
  await mkdir(folder)
  git(folder, 'init', '-b', 'main')
  for (let i = 0; i < 26; i += 1) {
    await writeFile(join(folder, 'notes.txt'), String(i))
    git(folder, 'add', '-A')
    git(folder, 'commit', '-m', `change ${i}`)
  }
  for (let i = 0; i < ACTIVE; i += 1) git(folder, 'branch', `task/active-${i}`)
  const record = (name: string, path: string, tasks: Task[]): ProjectRecord => ({ version: 1, project: { name, path }, docsLogPath: null, playNext: null, feature: null, tasks, unassignedMinutesByDay: {}, requests: [] })
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(home, '.queue-tea/notes', KEY), { recursive: true })
  await writeFile(
    join(home, '.queue-tea/projects', `${KEY}.json`),
    JSON.stringify(
      record('Demo realm', folder, [
        ...many(ACTIVE, i => makeTask({ id: `a${i}`, title: `Active quest ${i}`, state: 'current', branch: `task/active-${i}`, baseBranch: 'main', started: '2026-12-30T09:00:00+00:00', description: LINE.repeat(12), criteria: Array.from({ length: 9 }, (_, n) => `Thing ${n} works`) })),
        ...many(WAITING, i => makeTask({ id: `q${i}`, title: `Waiting quest ${i}`, description: LINE.repeat(4) })),
        ...many(12, i => makeTask({ id: `s${i}`, title: `Sealed quest ${i}`, blockedBy: ['q1'] })),
        ...many(45, i => makeTask({ id: `d${i}`, title: `Finished quest ${i}`, state: 'done', started: `${day(i + 1)}T09:00:00+00:00`, finished: `${day(i)}T10:00:00+00:00`, minutesByDay: { [day(i)]: 40 } })),
      ]),
    ),
  )
  for (let i = 0; i < 14; i += 1) await writeFile(join(home, '.queue-tea/projects', `other-${String(i).padStart(6, '0')}.json`), JSON.stringify(record(`Other realm ${i}`, join(home, `other-${i}`), [])))
  for (let i = 0; i < 40; i += 1) await writeFile(join(home, '.queue-tea/notes', KEY, `Note ${i}.md`), `# Note ${i}\n\n${`${LINE.repeat(4)}\n\n`.repeat(14)}`)
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, HOME: home, USERPROFILE: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage', QUEUE_TEA_OLLAMA_PORT: '1' },
  })
  page = await app.firstWindow()
  page.on('pageerror', err => console.log(`window: ${err.stack ?? err.message}`))
  await resize(1440, 900)
  await page.getByRole('navigation', { name: 'Realms' }).getByRole('button', { name: /Demo realm/ }).click()
})

test.afterAll(async () => {
  await app?.close().catch(() => {})
  await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

test('Home’s quests: five of fifteen show, all of them open in place, and what can start stays in reach', async () => {
  const quests = page.getByRole('complementary', { name: 'Quests' })
  const rows = quests.getByRole('button', { name: /^Active quest \d+/ })
  const canStart = quests.getByRole('heading', { name: `Can start · ${WAITING}` })
  const all = quests.getByRole('button', { name: `Show all ${ACTIVE} active quests` })
  await expect(quests.getByRole('heading', { name: `Active quests · ${ACTIVE}` })).toBeVisible()
  await expect(rows).toHaveCount(5)
  await expect(canStart).toBeInViewport()
  await expect(all).toHaveAttribute('aria-expanded', 'false')
  await shot('active-folded')

  const width = await rows.first().evaluate(row => row.getBoundingClientRect().width)
  await all.focus()
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(ACTIVE)
  const fewer = quests.getByRole('button', { name: 'Show fewer active quests' })
  await expect(fewer).toBeFocused()
  await expect(fewer).toHaveAttribute('aria-expanded', 'true')
  expect(await rows.first().evaluate(row => row.getBoundingClientRect().width)).toBe(width)
  await shot('active-open')
  for (const row of [rows.last(), canStart, quests.getByRole('button', { name: 'Start Waiting quest 0', exact: true })]) {
    await row.scrollIntoViewIfNeeded()
    await expect(row).toBeInViewport()
  }

  await fewer.focus()
  await page.keyboard.press('Space')
  await expect(rows).toHaveCount(5)
  await expect(all).toBeFocused()
  await expect(all).toBeInViewport()
})

test('the quest that is open shows while the rest are folded away', async () => {
  const quests = page.getByRole('complementary', { name: 'Quests' })
  const rows = quests.getByRole('button', { name: /^Active quest \d+/ })
  await quests.getByRole('button', { name: `Show all ${ACTIVE} active quests` }).click()
  await quests.getByRole('button', { name: /^Active quest 9/ }).click()
  await quests.getByRole('button', { name: 'Show fewer active quests' }).click()
  await expect(rows).toHaveCount(6)
  await expect(quests.getByRole('button', { name: /^Active quest 9/ })).toHaveAttribute('aria-current', 'true')
  await shot('active-opened')
})

const go = async (path: string) => {
  await page.evaluate(hash => void (window.location.hash = hash), `#${path}`)
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe(`#${path}`)
}
// Waits for what the box shows: one that is still short has nowhere to scroll.
const scrollTo = async (selector: string, top: number) => {
  const box = page.locator(selector)
  await expect.poll(() => box.evaluate(each => each.scrollHeight - each.clientHeight)).toBeGreaterThanOrEqual(top)
  await box.evaluate((each, to) => void (each.scrollTop = to), top)
}
const scrollOf = (selector: string) => page.locator(selector).evaluate(box => Math.round(box.scrollTop))
// A scroll is heard with the next frame.
const frame = () => page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

test('the toolbar and the header stay while a page scrolls, and it is where you left it when you come back', async () => {
  await go('/quests')
  const search = page.getByRole('searchbox', { name: 'Search quests' })
  await expect(search).toBeVisible()
  await scrollTo('.ld-list', 900)
  await scrollTo('.ld-detail', 120)
  await frame()
  await expect(search).toBeInViewport()
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeInViewport()
  await shot('quests-scrolled')
  await go('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await scrollTo('.main', 90)
  await frame()
  await go('/quests')
  await expect.poll(() => scrollOf('.ld-list')).toBe(900)
  await expect.poll(() => scrollOf('.ld-detail')).toBe(120)
  await go('/settings')
  await expect.poll(() => scrollOf('.main')).toBe(90)
})

test('a search starts at its top, and clearing it goes back to where the list was', async () => {
  await go('/quests')
  await expect.poll(() => scrollOf('.ld-list')).toBe(900)
  const search = page.getByRole('searchbox', { name: 'Search quests' })
  await search.fill('Waiting')
  await expect.poll(() => scrollOf('.ld-list')).toBe(0)
  await search.fill('')
  await expect.poll(() => scrollOf('.ld-list')).toBe(900)
})

test('the filters open over the list, and the list stays where it is', async () => {
  await go('/quests')
  const filters = page.getByRole('button', { name: /^Filters/ })
  const topOf = () => page.locator('.ld-list').evaluate(list => list.getBoundingClientRect().top)
  const before = await topOf()
  await filters.click()
  await expect(page.getByRole('group', { name: 'Filters' })).toBeInViewport()
  expect(await topOf()).toBe(before)
  await shot('quests-filters')
  await page.keyboard.press('Escape')
  await expect(filters).toHaveAttribute('aria-expanded', 'false')
  await expect(filters).toBeFocused()
})

test('the board keeps its columns’ names in view, and Done opens in place', async () => {
  await go('/plan/board')
  const done = page.getByRole('group', { name: /^Done/ })
  await expect(done.getByRole('listitem')).toHaveCount(12)
  await done.getByRole('button', { name: 'Show all 45 finished quests' }).click()
  await expect(done.getByRole('listitem')).toHaveCount(45)
  await scrollTo('.ld-list', 1_500)
  await expect(page.getByRole('heading', { name: /^Ready/ })).toBeInViewport()
  await shot('board-scrolled')
  await done.getByRole('button', { name: 'Show fewer finished quests' }).click()
  await expect(done.getByRole('listitem')).toHaveCount(12)
})

test('only the page scrolls in a small window: nothing that scrolls sits inside something else that does', async () => {
  await resize(900, 700)
  for (const path of ['/plan', '/plan/board', '/quests', '/notes', '/branches', '/calendar', '/hoard', '/settings']) {
    await go(path)
    await expect(page.locator('.page-h')).toBeVisible()
    await page.waitForTimeout(300)
    const nested = await page.evaluate(() => {
      const scrolls = (box: Element) => /auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1 && box.clientHeight > 2

      return [...document.querySelectorAll('.main *')].filter(box => scrolls(box) && box.parentElement?.closest('.main') !== null && [...document.querySelectorAll('.main, .main *')].some(outer => outer !== box && outer.contains(box) && scrolls(outer))).map(box => `${box.className} in ${[...document.querySelectorAll('.main, .main *')].filter(outer => outer !== box && outer.contains(box) && scrolls(outer)).map(outer => `${outer.className} ${outer.clientHeight}/${outer.scrollHeight}`).join(', ')}`)
    })
    expect(nested, path).toEqual([])
    // The XP row is over the page's header, and scrolls with the page.
    const tops = await page.evaluate(() => {
      const page = document.querySelector('.main') as HTMLElement
      page.scrollTop = 0

      return ['.main .hud', '.main .page-h'].map(each => Math.round((document.querySelector(each) as HTMLElement).getBoundingClientRect().top))
    })
    expect(tops[0], path).toBeLessThan(tops[1] ?? 0)
    await shot(`small${path.replaceAll('/', '-')}`)
  }
  await resize(1440, 900)
})

test('Hoard, Library and Settings stay in reach however many realms there are', async () => {
  await resize(1180, 620)
  const realms = page.getByRole('navigation', { name: 'Realms' })
  for (const name of ['Hoard', 'Library', 'Settings']) await expect(realms.getByRole('link', { name: new RegExp(`^${name}`) })).toBeInViewport()
  await realms.getByRole('button', { name: /Demo realm/ }).scrollIntoViewIfNeeded()
  await expect(realms.getByRole('button', { name: /Demo realm/ })).toBeInViewport()
  await shot('sidebar-low')
  await resize(1440, 900)
})

test('the realm you are in is in view, in any window', async () => {
  await resize(900, 700)
  await page.reload()
  await expect(page.locator('.side-realms .realm.sel')).toBeInViewport({ ratio: 1 })
  // What the person scrolled to stays theirs.
  await scrollTo('.side-realms', 0)
  await go('/plan')
  await page.waitForTimeout(300)
  expect(await scrollOf('.side-realms')).toBe(0)
  await resize(1440, 900)
})

test('the board’s names stay whole while it scrolls: folded columns too, with no card over them', async () => {
  await go('/plan/board')
  const names = page.locator('.pl-board-heads')
  await expect(names).toBeVisible()
  await scrollTo('.ld-list', 700)
  const gap = () => page.evaluate(() => {
    const list = document.querySelector('.ld-list') as HTMLElement

    return Math.round((document.querySelector('.pl-board-heads') as HTMLElement).getBoundingClientRect().top - list.getBoundingClientRect().top)
  })
  await expect.poll(gap).toBeLessThanOrEqual(0)
  await resize(900, 700)
  await scrollTo('.main', 700)
  await page.waitForTimeout(300)
  const rails = page.locator('.pl-rail-name:visible')
  expect(await rails.count()).toBeGreaterThan(0)
  const covered = await rails.evaluateAll(all => {
    const under = (document.querySelector('.page-h') as HTMLElement).getBoundingClientRect().bottom

    return all.filter(each => each.getBoundingClientRect().top < under).length
  })
  expect(covered).toBe(0)
  await shot('small-board-scrolled')
  await resize(1440, 900)
})

test('a long note keeps its buttons in view', async () => {
  await resize(900, 700)
  await go('/notes')
  await expect(page.locator('.nt-editor')).toBeVisible()
  await scrollTo('.nt-editor', 400)
  await expect(page.locator('.nt-head')).toBeInViewport({ ratio: 1 })
  await shot('small-note-scrolled')
  await resize(1440, 900)
})
