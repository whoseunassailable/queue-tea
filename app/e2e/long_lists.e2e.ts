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
