import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord, Task } from '../../types'

const APP = join(__dirname, '..')
const SHOTS = process.env.QUEUE_TEA_SHOTS
const DAY_MS = 86_400_000

let home: string
let app: ElectronApplication
let page: Page

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const TODAY = iso(Date.now() - new Date().getTimezoneOffset() * 60_000)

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
    created: '2026-10-20T09:00:00+02:00',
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

const record = (name: string, tasks: Task[], unassigned: Record<string, number> = {}): ProjectRecord => ({
  version: 1,
  project: { name, path: `/p/${name}` },
  docsLogPath: null,
  playNext: null,
  feature: null,
  tasks,
  unassignedMinutesByDay: unassigned,
  requests: [],
})

const won = (id: string, title: string, day: string, over: Partial<Task> = {}): Task =>
  task({ id, title, state: 'done', finished: `${day}T12:00:00+01:00`, difficulty: { expected: 'medium', actual: 'hard' }, minutesByDay: { [day]: 45 }, ...over })

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-pages-'))
  const folder = join(home, '.queue-tea/projects')
  await mkdir(folder, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(
    join(folder, 'alpha-abc123.json'),
    JSON.stringify(
      record(
        'alpha',
        [
          won('a1', 'Won this week', TODAY),
          won('a2', 'Won last week', iso(Date.parse(TODAY) - 7 * DAY_MS), { priority: 'urgent', difficulty: { expected: 'hard', actual: 'hard' } }),
          task({ id: 'a3', title: 'The boss', state: 'current', priority: 'urgent', minutesByDay: { [TODAY]: 20 } }),
        ],
        { [TODAY]: 30 },
      ),
    ),
  )
  await writeFile(join(folder, 'beta-def456.json'), JSON.stringify(record('beta', [task({ id: 'b1', title: 'Nothing won here' })])))
  await writeFile(join(folder, 'broken-fed321.json'), '{ not json')
  await writeFile(join(home, '.queue-tea/sessions/s-1.json'), JSON.stringify({ id: 's-1', projectPath: '/p/alpha', recordFile: 'x', currentTaskId: 'a3', isTurnRunning: false, cup: { mood: 'idle', line: '' }, allowance: { percent: 62, resetsAt: null }, options: { idleGapMinutes: 15, freshAtTokens: 100000, handoffAtPercent: 90, checkTimeoutSeconds: 10 }, heartbeat: Date.now(), startedAt: Date.now() }))

  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await page.getByRole('button', { name: /^alpha/ }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

test('Chronicle shows the week, and goes back to the last', async () => {
  await page.keyboard.press('Meta+7')

  await expect(page.getByRole('heading', { name: 'Chronicle' })).toBeVisible()
  await expect(page.locator('.summary')).toContainText('1 victory')
  await expect(page.locator('.summary')).toContainText('+50 XP')
  await expect(page.locator('.tbl')).toContainText('Won this week')
  await expect(page.locator('.tbl')).not.toContainText('Won last week')
  await page.waitForTimeout(200)
  await shot('chronicle')

  await page.getByRole('button', { name: 'Earlier week' }).click()

  await expect(page.locator('.tbl')).toContainText('Won last week')
  await expect(page.locator('.tbl')).not.toContainText('Won this week')
})

test('All realms is remembered, and says what it left out', async () => {
  await page.getByRole('button', { name: 'All realms' }).click()

  await expect(page.getByText("1 realm can't be read, so it's left out.")).toBeVisible()
  await expect.poll(async () => JSON.parse(await readFile(join(home, 'user-data/settings.json'), 'utf8')).chronicleScope).toBe('all')
})

test('a row opens with what it took', async () => {
  await page.getByRole('button', { name: 'Open Won last week' }).click()

  await expect(page.getByRole('region', { name: 'Won last week' }).getByRole('button', { name: 'File a follow-up…' })).toBeVisible()
})

test('Chronicle shows mana, today and the boss right now, and the week by quest', async () => {
  await page.getByRole('button', { name: 'This realm', exact: true }).click()
  await page.getByRole('button', { name: 'Later week' }).click()

  await expect(page.getByRole('heading', { name: 'Mana · all realms' })).toBeVisible()
  await expect(page.getByRole('img', { name: '38% of the 5-hour allowance left' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'The boss quest so far' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'By quest' }).getByText('Elsewhere, not on a quest')).toBeVisible()
  await expect(page.locator('.summary')).toContainText('· last week')
  await page.waitForTimeout(200)
  await shot('chronicle-now')
})

test('#/mana opens the Chronicle and leaves no step in the history', async () => {
  await page.evaluate(() => void (window.location.hash = '#/home'))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const entries = await page.evaluate(() => window.history.length)
  await page.evaluate(() => void (window.location.hash = '#/mana'))

  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/chronicle')
  await expect(page.locator('header.page-h h1')).toHaveText('Chronicle')
  expect(await page.evaluate(() => window.history.length)).toBe(entries + 1)
  await page.goBack()
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/home')
})

test('the Hoard counts every realm that reads', async () => {
  await page.getByRole('link', { name: 'Hoard', exact: true }).click()

  await expect(page.getByText('alpha · 2 victories')).toBeVisible()
  await expect(page.getByText('beta · 0 victories')).toBeVisible()
  await expect(page.getByText('0 gold', { exact: true })).toBeVisible()
  await expect(page.getByText("1 realm can't be read, so it's left out.")).toBeVisible()
  await page.waitForTimeout(200)
  await shot('hoard')
})

test('the Guild Hall shows the six helpers with their logos', async () => {
  await page.getByRole('link', { name: 'Guild Hall' }).click()

  await expect(page.locator('.member')).toHaveCount(6)
  for (const img of await page.locator('.portrait img').all()) {
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  }
  expect(await page.locator('.guild-h img').evaluate((el: HTMLImageElement) => el.naturalWidth > 0)).toBe(true)
  await shot('guild')

  await page.getByRole('button', { name: 'Copy the @-mention for Tea-DD' }).click()

  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('@queue-tea:tea-dd')
})

// The pages on the one page header: one header named for the page, at most
// one primary action and that one last, or just before Plan's view switch,
// which is always last, and nothing past the window's right edge when it's
// narrow. Plan's three views each draw it.
const HEADED = [
  ['#/hoard', 'Hoard'],
  ['#/settings', 'Settings'],
  ['#/library', 'Library'],
  ['#/chronicle', 'Chronicle'],
  ['#/plan', 'Plan'],
  ['#/plan/board', 'Plan'],
  ['#/plan/calendar', 'Plan'],
] as const

const sizeTo = async (w: number, h: number) => {
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.setContentSize(s.w, s.h), { w, h })
  await page.waitForFunction(width => window.innerWidth === width, w)
}

const checkHeaders = async (isNarrow: boolean) => {
  for (const [hash, name] of HEADED) {
    await page.evaluate(to => void (window.location.hash = to), hash)
    const header = page.locator('header.page-h')
    await expect(header.locator('h1')).toHaveText(name)
    await expect(header).toHaveCount(1)
    const views = header.getByRole('group', { name: 'Plan views' })
    if (name === 'Plan') {
      await expect(views.getByRole('button', { pressed: true })).toHaveText(hash === '#/plan' ? 'Backlog' : hash === '#/plan/board' ? 'Board' : 'Calendar')
      expect(await views.evaluate(el => el.parentElement?.classList.contains('page-h-actions') === true && el.nextElementSibling === null), `${hash}: the view switch is the last action`).toBe(true)
    }
    const primaries = header.locator('.btn.primary')
    expect(await primaries.count(), name).toBeLessThanOrEqual(1)
    if ((await primaries.count()) === 1) {
      const isLast = await primaries.evaluate(el => {
        const next = el.nextElementSibling
        return el.parentElement?.classList.contains('page-h-actions') === true && (next === null || (next.getAttribute('aria-label') === 'Plan views' && next.nextElementSibling === null))
      })
      expect(isLast, `${hash}: the primary is the last action, or just before the view switch`).toBe(true)
    }
    if (!isNarrow) continue
    await page.waitForTimeout(100)
    const over = await page.evaluate(() => {
      const main = document.querySelector('.main')!
      const edge = main.getBoundingClientRect().left + main.clientLeft + main.clientWidth
      return [...document.querySelectorAll('.page-h, .page-h *')].map(el => el.getBoundingClientRect()).filter(box => box.width > 0 && box.right > edge + 0.5).length
    })
    expect(over, `${name} at 760 px`).toBe(0)
  }
}

test('the pages with the one header name themselves, keep one primary last, and fit a narrow window', async () => {
  await checkHeaders(false)
  await sizeTo(760, 900)
  try {
    await checkHeaders(true)
  } finally {
    await sizeTo(1440, 900)
  }
})

test("a longer meta shortens itself rather than moving the header's buttons", async () => {
  await sizeTo(920, 900)
  try {
    await page.evaluate(() => void (window.location.hash = '#/chronicle'))
    const all = page.locator('header.page-h').getByRole('button', { name: 'All realms', exact: true })
    const before = await all.boundingBox()
    await all.click()
    await expect(page.locator('header.page-h .page-h-meta')).toHaveText('Across all realms')
    const after = await all.boundingBox()
    expect(after!.y).toBeCloseTo(before!.y, 0)
    expect(after!.x).toBeCloseTo(before!.x, 0)
    await page.locator('header.page-h').getByRole('button', { name: 'This realm', exact: true }).click()
  } finally {
    await sizeTo(1440, 900)
  }
})

test("the old Calendar link opens Plan's Calendar view in its place, and New event shows only there", async () => {
  await page.evaluate(() => void (window.location.hash = '#/home'))
  const before = await page.evaluate(() => window.history.length)
  await page.evaluate(() => void (window.location.hash = '#/calendar'))

  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/plan/calendar')
  expect(await page.evaluate(() => window.history.length)).toBe(before + 1)
  const header = page.locator('header.page-h')
  await expect(header.locator('h1')).toHaveText('Plan')
  await expect(header.getByRole('button', { name: 'New event…' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Calendar' })).toHaveCount(0)

  await header.getByRole('group', { name: 'Plan views' }).getByRole('button', { name: 'Backlog' }).click()
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/plan')
  await expect(page.locator('header.page-h').getByRole('group', { name: 'Plan views' })).toBeVisible()
  await expect(page.locator('header.page-h').getByRole('button', { name: 'New event…' })).toHaveCount(0)
})
