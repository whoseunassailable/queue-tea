import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { Task } from '../../types'

// Every page on the shared list-and-details layout keeps the picked item's
// details in view while the list scrolls under them: wide, where they sit
// beside the list, and narrower, where they float over it. Narrowest, the
// details are a page of their own with a way back.

const APP = join(__dirname, '..')
const KEY = 'long-abc123'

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
    created: '2026-10-20T09:00:00+02:00',
    started: null,
    finished: null,
    minutesByDay: {},
    effort: { understandingMessages: 0, improvingMessages: 0, filesRead: 0, filesChanged: 0, linesAdded: 0, linesRemoved: 0, filesTouched: 0 },
    files: { read: [], changed: [] },
    parentIds: [],
    ...over,
  }) as Task

// A realm long enough that both lists scroll well past one window.
const TASKS = [
  task({ id: 'now', title: 'The quest in hand', state: 'current', priority: 'urgent', branch: 'task/now', started: '2026-10-20T22:17:00+02:00' }),
  ...Array.from({ length: 30 }, (_, i) => task({ id: `q${i}`, title: `Waiting quest number ${i + 1}`, description: 'Something to read in the details.' })),
  task({ id: 'won', title: 'An old victory', state: 'done', finished: '2026-10-20T11:00:00+02:00', difficulty: { expected: 'medium', actual: 'medium' } }),
]

// Each page on the layout, with the list item that picks a quest and its
// title, or null where the item is the title itself.
const PAGES: { name: string; hash: string; item: string; title: string | null }[] = [
  { name: 'Home', hash: '#/home', item: '.hcard .hc-pick', title: '.hc-title' },
  { name: 'Quests', hash: '#/quests', item: '.qrow-open', title: '.qc-title' },
  { name: 'Plan backlog', hash: '#/plan', item: '.pl-title', title: null },
  { name: 'Plan board', hash: '#/plan/board', item: '.pl-card-title', title: null },
]

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-list-detail-'))
  const projects = join(home, '.queue-tea/projects')
  await mkdir(projects, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(join(projects, `${KEY}.json`), JSON.stringify({ version: 1, project: { name: 'Long realm', path: '/p/long' }, docsLogPath: null, playNext: null, feature: null, tasks: TASKS, unassignedMinutesByDay: {} }))
  app = await electron.launch({ args: [join(APP, 'out/main/main.js')], cwd: APP, env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' } })
  page = await app.firstWindow()
  await page.getByRole('button', { name: /^Long realm/ }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

const sizeTo = async (width: number) => {
  await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 800), width)
  await page.waitForFunction(w => window.innerWidth === w, width)
}

// Opens the page at the top of its list and picks a waiting quest near the
// top, so a scroll carries its row out of sight. Gives back the row and its title.
const pickSecond = async (hash: string, item: string, title: string | null) => {
  await page.evaluate(h => {
    window.location.hash = h
  }, hash)
  await page.locator('.main').evaluate(main => main.scrollTo(0, 0))
  const picked = page.locator(item).nth(1)
  // Without the main quest's ★, which the details show as a tag of their own.
  const name = (await (title === null ? picked : picked.locator(title)).textContent())!.replace('★', '').trim()
  await picked.click()

  return { picked, name }
}

// How much of the details shows in the window, once the scroll has settled.
const shownHeight = async () => {
  const box = await page.locator('.detail').first().boundingBox()
  const viewport = await page.evaluate(() => window.innerHeight)
  if (box === null || box.y < 0) return 0

  return Math.min(box.y + box.height, viewport) - box.y
}

for (const width of [1440, 1100, 900]) {
  for (const { name, hash, item, title } of PAGES) {
    test(`at ${width} px, ${name} keeps the picked quest's details in view with the list scrolled to its end`, async () => {
      await sizeTo(width)
      const { name: picked } = await pickSecond(hash, item, title)
      await expect(page.locator('.detail').first()).toBeVisible()
      await expect(page.locator('.ld-detail')).toContainText(picked)

      const scrolled = await page.locator('.main').evaluate(main => {
        main.scrollTo(0, main.scrollHeight)

        return main.scrollTop
      })
      // The list really scrolled, or the check below proves nothing.
      expect(scrolled).toBeGreaterThan(300)

      await expect.poll(shownHeight).toBeGreaterThan(100)
      await expect(page.locator('.ld-detail')).toContainText(picked)
    })
  }
}

// Floating, Plan's details start under its header, which holds the view
// switch, Filters and saved views, and rise only to the title strip once the
// header has scrolled away.
for (const width of [1100, 900]) {
  for (const { name, hash, item } of PAGES.filter(p => p.name.startsWith('Plan'))) {
    test(`at ${width} px, ${name}'s floating plan starts under the page header, so its views and filters stay in reach`, async () => {
      await sizeTo(width)
      await pickSecond(hash, item, null)
      const float = page.locator('.ld-detail')
      await expect(float).toBeVisible()
      const header = (await page.locator('.page-h').boundingBox())!
      const topOf = async () => (await float.boundingBox())!.y

      await expect.poll(topOf).toBeGreaterThanOrEqual(header.y + header.height)
      // A trial click fails if anything covers the button.
      await page.getByRole('button', { name: 'Board', exact: true }).click({ trial: true })
      await page.getByRole('button', { name: 'Filters', exact: true }).click({ trial: true })

      await page.locator('.main').evaluate(main => main.scrollTo(0, main.scrollHeight))
      const strip = (await page.getByTestId('title-bar').boundingBox())!
      await expect.poll(topOf).toBeLessThan(header.y + header.height)
      expect(await topOf()).toBeGreaterThanOrEqual(strip.y + strip.height)
    })
  }
}

test('at 1100 px, with a plan open over the backlog, Board still switches to the board', async () => {
  await sizeTo(1100)
  await pickSecond('#/plan', '.pl-title', null)
  await expect(page.locator('.ld-detail')).toBeVisible()

  await page.getByRole('button', { name: 'Board', exact: true }).click()

  await expect(page.locator('.pl-board')).toBeVisible()
})

for (const width of [1440, 1100]) {
  test(`at ${width} px, the board marks the card whose plan is open, as the backlog marks its row`, async () => {
    await sizeTo(width)
    const { name: picked } = await pickSecond('#/plan/board', '.pl-card-title', null)
    await expect(page.locator('.ld-detail')).toContainText(picked)

    const open = page.locator('.pl-card.open')
    await expect(open).toHaveCount(1)
    await expect(open).toHaveAttribute('aria-current', 'true')
    await expect(open.locator('.pl-card-title')).toHaveText(picked)
    await expect(page.locator('.pl-card[aria-current]')).toHaveCount(1)
  })
}

for (const { name, hash, item, title } of PAGES) {
  test(`at 760 px, ${name} shows the picked quest's details as a page, and Back returns to the list`, async () => {
    await sizeTo(760)
    const { name: picked } = await pickSecond(hash, item, title)

    await expect(page.locator('.ld-detail')).toContainText(picked)
    await expect(page.locator('.ld-list')).toHaveCount(0)
    await page.locator('.detail-back').click()

    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(page.locator(item).nth(1)).toBeVisible()
  })
}

test('at 1100 px, Escape closes the details on Quests and focus goes back to the picked row', async () => {
  await sizeTo(1100)
  const { name: picked } = await pickSecond('#/quests', '.qrow-open', '.qc-title')
  await expect(page.locator('.ld-detail')).toContainText(picked)

  await page.keyboard.press('Escape')

  await expect(page.locator('.ld-detail')).toHaveCount(0)
  await expect(page.locator('.qrow-open').nth(1)).toBeFocused()
})

for (const width of [1440, 1100]) {
  test(`at ${width} px, Escape closes the plan on Plan and focus goes back to the picked row`, async () => {
    await sizeTo(width)
    const { name: picked } = await pickSecond('#/plan', '.pl-title', null)
    await expect(page.locator('.ld-detail')).toContainText(picked)

    await page.keyboard.press('Escape')

    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(page.locator('.pl-title').nth(1)).toBeFocused()
  })
}

test('Plan keeps a plan opened in the backlog out of the board', async () => {
  await sizeTo(1440)
  const { name: picked } = await pickSecond('#/plan', '.pl-title', null)
  await expect(page.locator('.ld-detail')).toContainText(picked)

  await page.evaluate(() => {
    window.location.hash = '#/plan/board'
  })

  await expect(page.locator('.pl-board')).toBeVisible()
  await expect(page.locator('.ld-detail')).toHaveCount(0)
})
