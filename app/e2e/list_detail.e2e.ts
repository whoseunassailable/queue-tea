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
  // Tea-cide has two findings on the quest in hand, for its details' Review findings.
  task({
    id: 'now',
    title: 'The quest in hand',
    state: 'current',
    priority: 'urgent',
    branch: 'task/now',
    started: '2026-10-20T22:17:00+02:00',
    helpers: { on: ['tea-cide'], ran: ['tea-cide'], reminded: false },
    helperReports: {
      'tea-cide': {
        state: 'reported',
        at: '2026-10-20T21:00:00+02:00',
        round: 1,
        notes: [
          { kind: 'recommendation', text: 'Save hides below the fold at 900 px.', severity: 'high' },
          { kind: 'finding', text: 'The pager reads as a link.', severity: 'low' },
        ],
      },
    },
  } as Partial<Task> & { id: string; title: string }),
  ...Array.from({ length: 30 }, (_, i) => task({ id: `q${i}`, title: `Waiting quest number ${i + 1}`, description: 'Something to read in the details.' })),
  task({ id: 'won', title: 'An old victory', state: 'done', finished: '2026-10-20T11:00:00+02:00', difficulty: { expected: 'medium', actual: 'medium' } }),
]

// Each page on the layout, with the list item that picks a quest and its title.
const PAGES = [
  { name: 'Home', hash: '#/home', item: '.hcard .hc-pick', title: '.hc-title' },
  { name: 'Quests', hash: '#/quests', item: '.qrow-open', title: '.qc-title' },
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
const pickSecond = async (hash: string, item: string, title: string) => {
  await page.evaluate(h => {
    window.location.hash = h
  }, hash)
  await page.locator('.main').evaluate(main => main.scrollTo(0, 0))
  const picked = page.locator(item).nth(1)
  // Without the main quest's ★, which the details show as a tag of their own.
  const name = (await picked.locator(title).textContent())!.replace('★', '').trim()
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

test("at 1100 px, the page's keys wait while Tea-cide's findings are open over the floating details", async () => {
  await sizeTo(1100)
  await page.evaluate(() => {
    window.location.hash = '#/home'
  })
  const row = page.locator('.hc-pick[aria-label*="The quest in hand"]').first()
  await row.focus()
  await page.keyboard.press('Enter')
  const details = page.locator('.ld.floating .ld-detail')
  const review = details.getByRole('button', { name: 'Review findings' })
  await expect(review).toBeVisible()
  const picked = await page.locator('.hcard.on').textContent()

  await review.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Tea-cide’s findings' })
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('1 of 2')

  // ↓ is the sheet's next finding, never Home's next row.
  await page.keyboard.press('ArrowDown')
  await expect(sheet).toContainText('2 of 2')
  expect(await page.locator('.hcard.on').textContent()).toBe(picked)

  // One Esc closes the sheet alone: the details stay, with focus on Review findings.
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(details).toBeVisible()
  await expect(review).toBeFocused()
  expect(await page.locator('.hcard.on').textContent()).toBe(picked)

  // A second Esc is Home's own: the details close onto the row.
  await page.keyboard.press('Escape')
  await expect(details).toHaveCount(0)
  await expect(row).toBeFocused()
})

// Where focus is, once the window has drawn twice: what a person would see.
const focusAfterDraw = () =>
  page.evaluate(
    () =>
      new Promise<{ inSheet: boolean; label: string }>(done =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const now = document.activeElement
            done({ inSheet: now?.closest('[role="dialog"]') != null, label: now === null || now === document.body ? 'nothing' : (now.getAttribute('aria-label') ?? now.textContent?.trim() ?? '') })
          }),
        ),
      ),
  )

test("at 1100 px, a decision in Tea-cide's findings keeps focus on its choice while it saves, and the last ↓ hands it to ↑ beside it", async () => {
  await sizeTo(1100)
  await page.evaluate(() => {
    window.location.hash = '#/home'
  })
  const row = page.locator('.hc-pick[aria-label*="The quest in hand"]').first()
  await row.focus()
  await page.keyboard.press('Enter')
  const review = page.locator('.ld.floating .ld-detail').getByRole('button', { name: 'Review findings' })
  await review.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Tea-cide’s findings' })
  await expect(sheet).toContainText('1 of 2')
  const fix = sheet.getByRole('button', { name: /^Fix here/ })
  await expect(fix).toBeFocused()

  // The record's lock, held, keeps the save waiting (up to two seconds).
  const lock = join(home, '.queue-tea/projects', `${KEY}.json.lock`)
  await mkdir(lock)
  await page.keyboard.press('f')
  await expect(sheet.getByRole('status').filter({ hasText: 'Saving…' })).toBeVisible()
  expect(await focusAfterDraw()).toEqual({ inSheet: true, label: 'Fix hereF' })
  await rm(lock, { recursive: true, force: true })

  // Saved, the sheet moves on with focus still on the choice.
  await expect(sheet).toContainText('2 of 2')
  await expect(sheet.getByRole('status').filter({ hasText: 'Saving…' })).toHaveCount(0)
  await expect(fix).toBeFocused()

  // ↓ pressed to the last finding disables itself under the focus: focus
  // goes to ↑ beside it, with its ring, never to nothing or the sheet itself.
  await page.keyboard.press('ArrowUp')
  await expect(sheet).toContainText('1 of 2')
  const next = sheet.getByRole('button', { name: 'Next finding' })
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(sheet).toContainText('2 of 2')
  await expect(next).toBeDisabled()
  expect(await focusAfterDraw()).toEqual({ inSheet: true, label: 'Previous finding' })
  const previous = sheet.getByRole('button', { name: 'Previous finding' })
  await expect(previous).toBeFocused()
  expect(await previous.evaluate(b => b.matches(':focus-visible'))).toBe(true)
  // The dead ↓ looks it: dimmed, in the quiet ink, unlike the live ↑.
  const look = (b: HTMLElement) => `${getComputedStyle(b).color} ${getComputedStyle(b).opacity}`
  expect(await next.evaluate(look)).not.toBe(await previous.evaluate(look))

  // Undo pressed by keyboard puts focus back on the choice it undid, beside
  // it, not on the pager at the top of the sheet.
  await page.keyboard.press('Enter')
  await expect(sheet).toContainText('1 of 2')
  const undo = sheet.getByRole('button', { name: /^Undo/ })
  await undo.focus()
  await page.keyboard.press('Enter')
  await expect(undo).toHaveCount(0)
  await expect(fix).toBeFocused()
  expect(await fix.evaluate(b => b.matches(':focus-visible'))).toBe(true)

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(review).toBeFocused()
  await page.keyboard.press('Escape')
})
