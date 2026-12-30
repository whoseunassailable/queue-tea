import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

const APP = join(__dirname, '..')
const SHOTS = process.env.QUEUE_TEA_SHOTS

let home: string
let app: ElectronApplication
let page: Page

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true })
}
const run = () => page.getByRole('region', { name: 'Practice run' })
const width = (px: number) => page.setViewportSize({ width: px, height: 900 })
// Nothing runs past the side of the window.
const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-academy-'))
  const folder = join(home, '.queue-tea/projects')
  await mkdir(folder, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  for (const [key, name] of [['alpha-abc123', 'alpha'], ['beta-abc124', 'beta']] as const) {
    await mkdir(join(home, name))
    await writeFile(join(folder, `${key}.json`), JSON.stringify({ version: 1, project: { name, path: join(home, name) }, docsLogPath: null, playNext: null, feature: null, tasks: [], unassignedMinutesByDay: {}, requests: [] }))
  }
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    // Both names of the home folder, so no test reads the person's own on any system.
    env: { ...process.env, HOME: home, USERPROFILE: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await width(1440)
  await page.getByRole('button', { name: /^alpha/ }).click()
  await page.getByRole('link', { name: 'Guild Hall' }).click()
})
test.afterEach(async () => { await width(1440) })
test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true, maxRetries: 5 })
})

test('Tea-ch’s card opens the Academy, with the Guild Hall still lit', async () => {
  const card = page.getByRole('article', { name: 'Tea-ch' })
  await card.scrollIntoViewIfNeeded()
  await expect(card.getByText('Nothing to learn from yet.')).toBeVisible()
  await shot('academy-1-card')
  await card.getByRole('link', { name: 'Open the Academy ›' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Academy' })).toBeVisible()
  await expect(page.getByText('Reviews use the original profile.')).toBeVisible()
  await expect(page.locator('a.side-link', { hasText: 'Guild Hall' })).toHaveClass(/\bon\b/)
  await expect(page.getByRole('button', { name: 'Import evidence…' })).toBeFocused()
  await shot('academy-2-empty')
})

test('by keyboard alone: evidence, a lesson, a comparison stopped and run again', async () => {
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Add the practice example' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Imported.' })).toBeFocused()
  await shot('academy-3-evidence')
  await page.getByRole('button', { name: 'Draft lesson' }).press('Enter')
  await expect(page.getByLabel('When *', { exact: true })).toBeFocused()
  await shot('academy-4-draft')
  await page.getByRole('button', { name: 'Save' }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeFocused()
  await page.getByRole('button', { name: 'Mark reviewed' }).press('Enter')
  await expect(page.getByText('Reviewed. The lesson is locked, and can be compared now.')).toBeVisible()

  await page.keyboard.press('Control+Enter')
  await expect(run().getByText('Comparing pair 2 of 3.')).toBeVisible()
  await expect(run().getByRole('button', { name: 'Stop' })).toBeFocused()
  await shot('academy-5-running')
  await page.keyboard.press('Control+.')
  await expect(run().getByText(/You stopped it at pair 2 of 3/)).toBeVisible()
  await shot('academy-6-stopped')

  await page.keyboard.press('Control+Enter')
  await page.getByLabel('Why run it again? *').fill('To see it finish.')
  await page.getByRole('dialog').getByRole('button', { name: 'Run comparison' }).press('Enter')
  await expect(run().getByRole('button', { name: 'Run again…' })).toBeVisible({ timeout: 20_000 })
  await expect(run().getByText('Practice results can\'t be approved.')).toBeVisible()
  await expect(run().getByText('Earlier 1')).toBeVisible()
  await fits()
  await shot('academy-7-result')
  // What it wrote is under the test's own home.
  expect((await readdir(join(home, '.queue-tea/teach/alpha-abc123'))).length).toBeGreaterThan(3)
})

test('a run outlives a realm switch, is told of there, and is stopped from there', async () => {
  await page.keyboard.press('Control+Enter')
  await page.getByLabel('Why run it again? *').fill('To switch away.')
  await page.getByRole('dialog').getByRole('button', { name: 'Run comparison' }).press('Enter')
  await expect(run().getByRole('button', { name: 'Stop' })).toBeVisible()
  await page.getByRole('button', { name: /^beta/ }).click()
  await expect(page.getByText('Tea-ch is comparing in alpha.')).toBeVisible()
  await expect(page.getByText('Nothing to learn from yet')).toBeVisible()
  await shot('academy-8-other-realm')
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByText('Tea-ch is comparing in alpha.')).toBeHidden()
  await page.getByRole('button', { name: /^alpha/ }).click()
})

test('narrow, one pane shows at a time and nothing is cut off', async () => {
  await width(900)
  await page.getByRole('button', { name: /^Lessons 1/ }).click()
  await page.getByRole('button', { name: /^L-1/ }).click()
  await expect(page.locator('#ac-title')).toBeFocused()
  await fits()
  const foot = await page.locator('.ac-foot').boundingBox()
  expect(foot!.y + foot!.height).toBeLessThanOrEqual(901)
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, 'academy-9-narrow.png') })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^L-1/ })).toBeFocused()
  await shot('academy-10-narrow-list')
})

test('a rejected lesson stays in the record with nothing more to do', async () => {
  await page.getByRole('button', { name: /^L-1/ }).click()
  await page.getByRole('button', { name: 'Reject…' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Cancel' })).toBeFocused()
  await shot('academy-11-reject')
  await page.getByRole('dialog').getByRole('button', { name: 'Reject' }).click()
  await expect(page.getByText('Rejected. Kept for the record.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Run again|Approve and|Reject…/ })).toHaveCount(0)
})
