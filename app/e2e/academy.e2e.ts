import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import { activationUseCases } from '../../hooks/features/teach/domain/usecases/activation'
import { comparison, idsOf, openReview } from '../../tests/unit/teach/comparison'
import { must } from '../../tests/unit/teach/fixtures'
import { createLogger } from '../main/core/logger'
import { nodeHost } from '../main/core/node_host'
import { openTeachStore } from '../main/features/teach/data/teach_store'
import { makeTask } from '../main/features/tasks/api/fixtures'
import { evidenceOf, real, recordsOf, textOf } from '../main/features/teach/domain/academy_file_fixtures'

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
  for (const [key, name] of [['alpha-abc123', 'alpha'], ['beta-abc124', 'beta'], ['gamma-abc125', 'gamma']] as const) {
    await mkdir(join(home, name))
    await writeFile(join(folder, `${key}.json`), JSON.stringify({ version: 1, project: { name, path: join(home, name) }, docsLogPath: null, playNext: null, feature: null, tasks: [], unassignedMinutesByDay: {}, requests: [] }))
  }
  await launch()
  await page.getByRole('button', { name: /^alpha/ }).click()
})
const launch = async () => {
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    // Both names of the home folder, so no test reads the person's own on any system.
    env: { ...process.env, HOME: home, USERPROFILE: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await width(1440)
}
test.afterEach(async () => { await width(1440) })
test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true, maxRetries: 5 })
})

const openAcademy = async () => {
  await page.getByRole('button', { name: 'More for Tea-ch' }).click()
  await page.getByRole('menuitem', { name: 'Open the Academy' }).click()
}
// A realm pressed opens its Home, so its Academy is opened from there.
const openAcademyOf = async (realm: string) => {
  await page.getByRole('navigation', { name: 'Realms' }).getByRole('button', { name: new RegExp(`^${realm}`) }).click()
  await expect(page).toHaveURL(/#\/home$/)
  await openAcademy()
}

test('Tea-ch’s menu opens the Academy, with Home still lit', async () => {
  await shot('academy-1-menu')
  await openAcademy()
  await expect(page.getByRole('heading', { level: 1, name: 'Tea-ch’s Academy' })).toBeVisible()
  await expect(page.getByText('No lesson is in use: reviews work the way they came.')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.ac-empty').getByRole('button', { name: /^Turn on for / })).toBeFocused()
  await shot('academy-2-empty')
})

test('by keyboard alone: evidence, a lesson, a comparison stopped and run again', async () => {
  // "Turn on" comes first, and then the ways to bring evidence in.
  const practice = page.getByRole('button', { name: 'Add the practice example' })
  await expect(page.getByRole('button', { name: /^Turn on/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(practice).toBeFocused()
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
  await openAcademyOf('beta')
  await expect(page.getByText('Tea-ch is comparing in alpha.')).toBeVisible()
  await expect(page.getByText('Learning is off for beta')).toBeVisible()
  await shot('academy-8-other-realm')
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByText('Tea-ch is comparing in alpha.')).toBeHidden()
  await openAcademyOf('alpha')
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

test('an export goes where it is saved, and deleting evidence takes its text off the disk', async () => {
  const file = join(home, 'alpha-export.json')
  // The system's own save window can't be driven from here, so it answers at once.
  await app.evaluate(({ dialog }, filePath) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath }) }, file)
  await page.getByRole('button', { name: 'Export…' }).click()
  await expect(page.getByText(/^Exported \d+ records to alpha-export\.json\.$/)).toBeVisible()
  const before = await readFile(file, 'utf8')
  const evidence = (JSON.parse(before) as { records: { kind: string; text: string }[] }).records.filter(r => r.kind === 'evidence')
  expect(evidence).toHaveLength(1)

  await page.getByRole('button', { name: /^Evidence 1/ }).click()
  await page.getByRole('button', { name: /^Practice example/ }).click()
  await page.getByRole('button', { name: 'Delete evidence…' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expect(page.getByRole('dialog').getByText(/Lesson L-1 learned from it and goes on hold; \d+ results? stops? counting\./)).toBeVisible()
  await fits()
  await shot('academy-12-delete')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Deleted.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import a finished quest…' })).toBeFocused()
  const teach = join(home, '.queue-tea/teach')
  const files = (await readdir(teach, { recursive: true, withFileTypes: true })).filter(f => f.isFile())
  const kept = await Promise.all(files.map(f => readFile(join(f.parentPath, f.name), 'utf8')))
  expect(kept.length).toBeGreaterThan(5)
  expect(kept.filter(text => text.includes(JSON.stringify(evidence[0]!.text).slice(1, 60)))).toEqual([])

  await page.getByRole('button', { name: /^Lessons 1/ }).click()
  await page.getByRole('button', { name: /^L-1/ }).click()
  await expect(page.getByText('Evidence this lesson learned from was deleted, so it isn’t used.')).toBeVisible()
  await shot('academy-13-on-hold')
})

test('results made elsewhere come in from a file, with the numbers behind them, and can’t be approved', async () => {
  const file = join(home, 'pilot.json')
  await writeFile(file, textOf(recordsOf(real({}, evidenceOf('It gave a woodlouse twelve legs.', 'beta-abc124'))), 'beta-abc124'))
  // The system's own open window can't be driven from here, so it answers at once.
  await app.evaluate(({ dialog }, path) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] }) }, file)
  await page.getByRole('button', { name: 'Import results…' }).click()
  await expect(page.getByText('That file is from another realm, so nothing was imported.')).toBeVisible()
  await openAcademyOf('beta')
  await expect(page.getByText('Learning is off for beta')).toBeVisible()
  await page.getByRole('button', { name: 'Import results…' }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Imported 1 comparison from pilot.json.' })).toBeFocused()
  const real1 = page.getByRole('region', { name: 'Comparison' })
  await expect(real1.getByRole('row', { name: /^late-reply · what the lesson is for/ })).toContainText('20 of 20')
  await expect(real1.getByRole('button', { name: 'Approve and activate…' })).toHaveAttribute('aria-disabled', 'true')
  await real1.getByText('Why it can’t be approved').click()
  await fits()
  await shot('academy-14-results')
  await width(900)
  await fits()
  await shot('academy-15-results-narrow')
  await width(1440)
  // A real comparison names its helper and kind of task, and is still unknown.
  const standings = page.locator('details.ac-standings')
  await standings.getByText('Qualified for: nothing yet').click()
  await expect(standings.getByRole('row').nth(2)).toContainText('tea-ddlate-reply○ Unknown: no result has been approved for it.')
  await expect(standings.getByRole('button')).toHaveCount(0)
  await standings.scrollIntoViewIfNeeded()
  await fits()
  await shot('academy-17-standings')
  await openAcademyOf('alpha')
  await page.getByRole('button', { name: /^Lessons 1/ }).click()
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

test('a lesson profile put in use is rolled back from the window, to exactly the profile before', async () => {
  // Nothing real can be approved while no evaluator is protected, so the approval is written here, by the real store
  // and the review the unit tests use. The app then holds it, and everything after that is the app's own.
  const log = createLogger('dev', () => {})
  const store = openTeachStore({ host: nodeHost(log, async () => ({ exitCode: 1, stdout: '', stderr: '' })), home, now: Date.now, log }, 'beta-abc124')
  const deps = { store: store.learning, evidence: store.evidence, registry: store.profiles, now: Date.now }
  const { approve, inUse } = activationUseCases(openReview)
  const [realm, role] = ['beta-abc124', 'review']
  const evidence = evidenceOf('It gave a starfish no legs.', realm)
  const own = { realm, role }
  const parts = comparison({
    baseline: { ...own, id: 'roll-before' }, candidate: { ...own, id: 'roll-after' }, lesson: { ...own, id: 'lesson-9-r1', sources: [evidence.id] }, policy: { realm, id: 'roll-policy' },
    experiment: { ...own, id: 'roll-run' }, receipt: { realm, id: 'roll-receipt', experiment: 'roll-run' }, scores: { realm, id: 'roll-scores', experiment: 'roll-run' },
  })
  must(await store.evidence.add(evidence))
  for (const record of [parts.experiment, parts.policy, parts.baseline, parts.candidate, ...parts.lessons, parts.receipt, parts.scores]) must(await store.learning.put(record, null))
  const approval = must(await approve(deps, realm, { ids: idsOf(parts), seen: { receipt: parts.receipt.hash, scores: parts.scores.hash, head: null } }))
  expect(must(await inUse(deps, realm, role)).profile).toEqual(parts.candidate)

  await openAcademyOf('beta')
  const strip = page.getByRole('list', { name: 'What Tea-ch can do now' })
  await expect(strip.getByText(/^⚠ Lesson profile L-9 is on hold, so it isn’t used/)).toBeVisible()
  await strip.getByRole('button', { name: 'Roll back…' }).press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expect(dialog.getByText(`Now: lesson profile L-9 (${parts.candidate.hash.slice(7, 15)}…) → After: the profile before it (${parts.baseline.hash.slice(7, 15)}…)`)).toBeVisible()
  await shot('academy-16-roll-back')
  // Only asked so far: the disk still says it is in use.
  expect(must(await inUse(deps, realm, role)).head).toBe(approval.hash)
  await dialog.getByRole('button', { name: 'Roll back' }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Rolled back.' })).toBeFocused()
  await expect(strip.getByText('No lesson is in use: reviews work the way they came.')).toBeVisible()
  await expect(strip.getByRole('button', { name: 'Roll back…' })).toHaveCount(0)

  expect(must(await inUse(deps, realm, role))).toMatchObject({ status: 'original', profile: parts.baseline, canRollBack: false })
  const history = must(await store.profiles.history(realm, role))
  expect(history).toHaveLength(2)
  expect(history[0]).toEqual(approval)
  expect(history[1]).toMatchObject({ action: 'rollback', from: parts.candidate.hash, to: parts.baseline.hash, undoes: approval.hash })
})

test('a lesson written as steps, saved and shown with its numbers', async () => {
  await openAcademyOf('gamma')
  await page.getByRole('button', { name: 'Add the practice example' }).press('Enter')
  await page.getByRole('button', { name: 'Draft lesson' }).press('Enter')
  await expect(page.getByLabel('When *', { exact: true })).toBeFocused()
  await page.getByLabel(/^Steps, in order/).press('Space')
  const steps = page.getByLabel('Do, one step on each line *')
  await steps.fill('1. Select one item, then another.')
  await page.getByRole('button', { name: 'Save' }).press('Enter')
  await expect(page.getByText('Write 2 to 8 steps, one on each line. There is 1 now.')).toBeVisible()
  await expect(steps).toBeFocused()
  await steps.fill('1. Select one item, then another.\n2. Let the first answer arrive late.\n3. Check that the details belong to the selected item.')
  await shot('academy-18-steps-form')
  await page.getByRole('button', { name: 'Save' }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeFocused()
  await expect(page.locator('.ac-fields').getByRole('listitem')).toHaveCount(3)
  await expect(page.locator('pre.ac-text')).toContainText('Work in these steps, in order:\n1. Select one item, then another.\n2. Let')
  await fits()
  await shot('academy-19-steps')
  await width(900)
  await fits()
  await shot('academy-20-steps-narrow')
})

test('learning from finished quests: off as it comes, on, sorted at the next start, and off again', async () => {
  await openAcademyOf('gamma')
  const saved = join(home, '.queue-tea/teach/gamma-abc125/learning/learning.json')
  const read = async () => JSON.parse(await readFile(saved, 'utf8'))
  const check = (isOk: boolean) => ({ command: 'npm test -- SECRET-COMMAND', isOk, isTest: true, at: new Date().toISOString(), summary: 'SECRET-SUMMARY' })
  const quest = (id: string, title: string, ...checks: boolean[]) => ({
    ...makeTask({ id, title }), state: 'done', finished: new Date().toISOString(), messages: ['SECRET-PROMPT'], minutesByDay: { [new Date().toISOString().slice(0, 10)]: 42 },
    checkpoint: { written: null, goal: '', acceptance: [], changes: [], decisions: [], rejected: [], remaining: [], blockers: [], nextAction: '', seen: { at: new Date().toISOString(), files: [], commands: checks.map(check), git: null } },
  })
  const tasks = [quest('t-before', 'Finished while it was off', false)]
  const board = () => writeFile(join(home, '.queue-tea/projects/gamma-abc125.json'), JSON.stringify({ version: 1, project: { name: 'gamma', path: join(home, 'gamma') }, docsLogPath: null, playNext: null, feature: null, tasks, unassignedMinutesByDay: {}, requests: [] }))
  await board()

  let panel = page.locator('details.ac-learning')
  await panel.locator('summary').first().click()
  await expect(panel.getByText(/^Never a title, a message, a file name or code\./)).toBeVisible()
  await panel.scrollIntoViewIfNeeded()
  await fits()
  await shot('academy-21-learning-off')
  await expect(readFile(saved, 'utf8')).rejects.toThrow('ENOENT')
  await panel.getByRole('button', { name: 'Turn on for gamma' }).press('Enter')
  await expect(panel.getByRole('status')).toBeFocused()
  await expect(panel.getByRole('status')).toHaveText('On for gamma, from the next quest you finish.')

  tasks.push(quest('t-late', 'Keep the newest reply on screen', true, false), quest('t-fine', 'Rename the settings page', true))
  await board()
  await expect(panel.getByText('Everything kept (2)')).toBeVisible()
  await expect(panel.getByText('Not sorted yet. 2 waiting to be sorted, 0 with nothing to look at.')).toBeVisible()
  expect(JSON.stringify(await read())).not.toMatch(/SECRET|newest reply|t-before/)

  // The day's sorting is also made up for at the next start.
  await app.close()
  await launch()
  await openAcademyOf('gamma')
  panel = page.locator('details.ac-learning')
  await panel.getByText('Learning from finished quests: on · 1 to look at').click()
  await expect(panel.getByRole('list', { name: 'Worth a look' }).getByRole('listitem')).toHaveCount(1)
  await expect(panel.getByRole('list', { name: 'Worth a look' })).toContainText('Its last check failed.1 check passed, 1 failed · 42 min')
  await panel.getByText('Everything kept (2)').click()
  await shot('academy-22-learning-on')
  await width(900)
  await fits()
  await panel.scrollIntoViewIfNeeded()
  await shot('academy-23-learning-narrow')
  await width(1440)

  await panel.getByRole('button', { name: 'Import evidence from Keep the newest reply on screen…' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('radio', { name: /Keep the newest reply on screen/ })).toBeChecked()
  await shot('academy-24-learning-import')
  await page.keyboard.press('Escape')

  await panel.getByRole('button', { name: 'Turn off' }).press('Enter')
  await expect(panel.getByRole('status')).toContainText('Off. Nothing more is kept or sorted.')
  const off = await read()
  expect(off).toMatchObject({ isOn: false, since: null })
  tasks.push(quest('t-after', 'Finished after it was off', false))
  await board()
  // Longer than the app's own sweep of the folder.
  await page.waitForTimeout(6_000)
  expect(await read()).toEqual(off)
  await panel.getByRole('button', { name: 'Delete all…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(panel.getByText(/^Everything kept/)).toHaveCount(0)
  expect((await read()).outcomes).toEqual([])
})
