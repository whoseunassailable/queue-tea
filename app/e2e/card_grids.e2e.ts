import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import { emptyRecord } from '../../hooks/shared/records/data/datasources/record_source'
import { makeTask } from '../main/features/tasks/api/fixtures'
import { openInMissionControl } from './mission'

// Cards side by side, stacked and in a row: none leaves a hole, and the parts
// that say the same thing look the same. The realm is a small git repository in
// a temporary HOME, so Branches has a graph to show; nothing is committed in it
// after the setup.
const APP = join(__dirname, '..')
const SHOTS = process.env.QUEUE_TEA_SHOTS

let home: string
let app: ElectronApplication
let page: Page

type Box = { top: number; bottom: number; left: number; right: number }

const boxes = (selector: string): Promise<Box[]> =>
  page.locator(selector).evaluateAll(els => els.map(el => {
    const r = el.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
  }))

const width = async (w: number) => {
  await app.evaluate(({ BrowserWindow }, x) => BrowserWindow.getAllWindows()[0]!.setContentSize(x, 900), w)
  await page.waitForFunction(x => window.innerWidth === x, w)
}

const go = async (hash: string) => {
  await page.evaluate(h => { window.location.hash = h }, hash)
  await page.waitForTimeout(300)
}

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}

test.beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-grids-')))
  const repo = join(home, 'demo')
  await mkdir(repo, { recursive: true })
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' }
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env })
  git('init', '-q', '-b', 'main')
  await writeFile(join(repo, 'a.txt'), 'a')
  git('add', '.')
  git('commit', '-qm', 'first')
  git('checkout', '-qb', 'task/bridge')
  await writeFile(join(repo, 'b.txt'), 'b')
  git('add', '.')
  git('commit', '-qm', 'bridge')
  git('checkout', '-q', 'main')

  const folder = join(home, '.queue-tea/projects')
  await mkdir(folder, { recursive: true })
  const won = (id: string, finished: string) => makeTask({ id, title: `Won ${id}`, state: 'done', finished, difficulty: { expected: 'medium', actual: 'medium' } })
  const tasks = [
    makeTask({ id: 'now', title: 'Finish the bridge', state: 'current', branch: 'task/bridge', baseBranch: 'main', worktreePath: repo, started: '2026-10-20T09:00:00+02:00' }),
    makeTask({ id: 'next', title: 'Fix the documentation' }),
    makeTask({ id: 'later', title: 'Fix cut-off text in diagrams' }),
    won('w1', '2026-10-20T11:00:00+02:00'),
    won('w2', '2026-11-25T23:00:00+01:00'),
  ]
  await writeFile(join(folder, 'demo-abc123.json'), JSON.stringify({ ...emptyRecord('Demo realm', repo), tasks }))

  await openInMissionControl(home)
  app = await electron.launch({ args: [join(APP, 'out/main/main.js')], cwd: APP, env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' } })
  page = await app.firstWindow()
  await page.getByRole('navigation', { name: 'Realms' }).getByRole('button', { name: /Demo realm/ }).click()
  await page.getByRole('button', { name: 'Night sky' }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

test('on the Hoard the two cards end level and every badge row is full', async () => {
  for (const w of [1440, 1100, 900]) {
    await width(w)
    await go('#/hoard')
    await expect(page.locator('.bdg')).toHaveCount(7)
    const cards = await boxes('.hoard-grid > section')
    if (cards[0]!.top === cards[1]!.top) expect(Math.abs(cards[0]!.bottom - cards[1]!.bottom), `${w}`).toBeLessThan(1)

    const [grid] = await boxes('.badge-grid')
    const badges = await boxes('.bdg')
    const titles = await boxes('.bdg b')
    const rows = [...new Set(badges.map(b => Math.round(b.top)))]
    for (const top of rows) {
      const row = badges.map((b, i) => ({ b, title: titles[i]! })).filter(({ b }) => Math.round(b.top) === top)
      expect(Math.abs(Math.max(...row.map(({ b }) => b.right)) - grid!.right), `${w} row at ${top}`).toBeLessThan(1)
      expect(new Set(row.map(({ title }) => Math.round(title.top))).size, `${w} titles at ${top}`).toBe(1)
    }
    await shot(`hoard-${w}`)
  }
})

test('a locked dragon stage reads on the day sky as well as at night', async () => {
  await width(1440)
  await go('#/hoard')
  for (const sky of ['Day sky', 'Night sky']) {
    await page.getByRole('button', { name: sky }).click()
    const locked = page.locator('.stage-i.locked').first()
    await expect(locked).toBeVisible()
    expect(await locked.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('dashed')
    // Grey and darkened, not the gold dragon faded into the card.
    expect(await locked.locator('.art').evaluate(el => getComputedStyle(el).filter)).toContain('grayscale(1)')
    await shot(`stages-${sky.split(' ')[0]!.toLowerCase()}`)
  }
})

// The realm's GitHub row's own button, Connect GitHub.
const github = () => page.locator('main .set-row').filter({ hasText: 'GitHub ·' }).getByRole('button')

test("Settings' cards stack with no hole under a short one", async () => {
  for (const w of [1440, 1100]) {
    await width(w)
    await go('#/settings')
    await expect(github()).toBeVisible()
    const cards = await boxes('main .set-grid:has(#set-realm) > section')
    const columns = [...new Set(cards.map(c => Math.round(c.left)))]
    for (const left of columns) {
      const column = cards.filter(c => Math.round(c.left) === left).sort((a, b) => a.top - b.top)
      for (let i = 1; i < column.length; i++) expect(column[i]!.top - column[i - 1]!.bottom, `${w} column at ${left}`).toBeLessThan(20)
    }
  }
  // Show in Finder (File Explorer on Windows) and Connect GitHub are the same level of action, at one size.
  const finder = await page.getByRole('button', { name: /^Show in (Finder|File Explorer)$/ }).boundingBox()
  const connect = await github().boundingBox()
  expect(connect!.height).toBe(finder!.height)
  await shot('settings')
})

test("Settings' sidebar highlight is a link's height and runs under Update", async () => {
  await width(1440)
  await go('#/settings')
  const settings = await page.locator('.app-update > .side-link').boundingBox()
  const library = await page.getByRole('link', { name: 'Library', exact: true }).boundingBox()
  const update = await page.locator('.update-button').boundingBox()
  expect(settings!.height).toBe(library!.height)
  expect(settings!.x + settings!.width).toBeGreaterThan(update!.x + update!.width)
})

test("Branches' filter and its time sit in the header, not on the sky", async () => {
  await width(1440)
  await go('#/branches')
  const header = page.locator('header.page-h')
  await expect(header.getByText(/^Looked at /)).toBeVisible()
  await expect(header.getByLabel('Show branches')).toBeVisible()
  await shot('branches')
})

test('the sky dial draws its five marks at one size', async () => {
  const marks = await boxes('.dial .dial-mark')
  expect(marks).toHaveLength(5)
  for (const mark of marks) {
    expect(Math.round(mark.right - mark.left)).toBe(16)
    expect(Math.round(mark.bottom - mark.top)).toBe(16)
  }
})

test("a quest row's + Child shows on the row you point at", async () => {
  await width(1440)
  await go('#/quests')
  const row = page.locator('.qrow').filter({ hasText: 'Fix cut-off text in diagrams' })
  const add = row.getByRole('button', { name: /Add a child quest/ })
  await page.mouse.move(0, 0)
  await expect(add).toHaveCSS('opacity', '0')
  await row.hover()
  await expect(add).toHaveCSS('opacity', '1')
  await expect(add).toHaveText('+ Child')
})
