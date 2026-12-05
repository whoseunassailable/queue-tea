import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { Task } from '../../types'

// Plan's quest pane stays inside the window, however long the quest titles it
// lists. Its "Pick a quest" menu once took the width of its longest title and
// pushed the whole page sideways. No other e2e walks Plan's pane, so it has a
// file of its own.

const APP = join(__dirname, '..')
const KEY = 'plan-abc123'
const LONG = 'A quest whose title runs on and on, far longer than any pane is wide, past eighty letters'
const LONGER = 'Another quest with a very long title that names every step it will take, one by one, at length'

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

const TASKS = [task({ id: 'long', title: LONG }), task({ id: 'longer', title: LONGER }), ...Array.from({ length: 4 }, (_, i) => task({ id: `q${i}`, title: `Waiting quest number ${i + 1}` }))]

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-plan-pane-'))
  const projects = join(home, '.queue-tea/projects')
  await mkdir(projects, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(join(projects, `${KEY}.json`), JSON.stringify({ version: 1, project: { name: 'Plan realm', path: '/p/plan' }, docsLogPath: null, playNext: null, feature: null, tasks: TASKS, unassignedMinutesByDay: {} }))
  app = await electron.launch({ args: [join(APP, 'out/main/main.js')], cwd: APP, env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' } })
  page = await app.firstWindow()
  await page.getByRole('button', { name: /^Plan realm/ }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

const sizeTo = async (width: number) => {
  await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 800), width)
  await page.waitForFunction(w => window.innerWidth === w, width)
}

// How far the page, and the main column, reach past their own width.
const overflow = () =>
  page.evaluate(() => {
    const doc = document.scrollingElement!
    const main = document.querySelector<HTMLElement>('.main')!

    return { page: doc.scrollWidth - doc.clientWidth, main: main.scrollWidth - main.clientWidth }
  })

const VIEWS = [
  { name: 'backlog', hash: '#/plan', opener: '.pl-title' },
  { name: 'board', hash: '#/plan/board', opener: '.pl-card-title' },
]

for (const width of [1440, 900]) {
  for (const { name, hash, opener } of VIEWS) {
    test(`at ${width} px, a long-titled quest opened from Plan's ${name} keeps the page from scrolling sideways`, async () => {
      await sizeTo(width)
      await page.evaluate(h => {
        window.location.hash = h
      }, hash)
      await page.locator(opener).filter({ hasText: LONG }).first().click()
      const pick = page.locator('.pl-pane select').last()
      await expect(page.getByRole('heading', { name: LONG })).toBeVisible()
      // The menu lists the other long title, which once set its width.
      await expect(pick.locator('option', { hasText: LONGER })).toHaveCount(1)

      await expect.poll(overflow).toEqual({ page: 0, main: 0 })
      const box = (await pick.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    })
  }
}
