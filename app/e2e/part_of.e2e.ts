import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord, Task } from '../../types'

// New quest's Part of in a realm with ten sagas, at the window sizes where it
// used to clip: no other file seeds that many sagas or resizes the sheet.
const APP = join(__dirname, '..')
const KEY = 'demo-abc123'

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
    description: null,
    criteria: [],
    review: null,
    ...over,
  }) as Task

// Ten sagas with long titles and two-figure chapter counts, and a lone quest
// whose title is longer than the sheet, the newest, so it's offered.
const SAGAS = Array.from({ length: 10 }, (_, i) => [
  task({ id: `s${i}`, title: `Saga number ${i + 1} with a title long enough to need cutting short`, created: `2026-10-${String(10 + i).padStart(2, '0')}T09:00:00+02:00` }),
  ...Array.from({ length: 12 }, (_, j) => task({ id: `s${i}-${j}`, title: `Chapter ${j + 1}`, parentIds: [`s${i}`], state: j < i ? 'done' : 'queued', finished: j < i ? '2026-10-20T11:00:00+02:00' : null })),
]).flat()

const SEED: ProjectRecord = {
  version: 1,
  project: { name: 'Demo realm', path: '/p/demo' },
  docsLogPath: null,
  playNext: null,
  feature: 's0',
  tasks: [...SAGAS, task({ id: 'long', created: '2026-11-01T09:00:00+02:00', title: 'A lone quest with a much longer name to see that the select is cut short and never widens the sheet past its fields' })],
  unassignedMinutesByDay: {},
  requests: [],
}

const dialog = () => page.getByRole('dialog')

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-part-of-'))
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify(SEED, null, 2))
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

for (const [width, height] of [
  [1440, 900],
  [900, 600],
] as const) {
  test(`at ${width} × ${height} every saga shows its count and bar, the list stays inside the fields, and the sheet clears the tabs, and below 1180 px the whole top bar`, async () => {
    await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size.width, size.height), { width, height })
    await page.waitForFunction(size => window.innerWidth === size.width && window.innerHeight === size.height, { width, height })
    await page.locator('.top').getByRole('button', { name: 'New quest' }).click()
    const sagas = dialog().getByRole('group', { name: 'Sagas' })
    // The engine offers at most ten: five sagas to file under and five lone
    // quests, which here are sagas too, but one.
    await expect(sagas.getByRole('checkbox')).toHaveCount(10)

    const layout = await page.evaluate(() => {
      const list = document.querySelector<HTMLElement>('.saga-picks')!
      const box = list.getBoundingClientRect()
      const style = getComputedStyle(list)
      // The content box: inside the padding and the gutter kept for a scroll bar.
      const contentRight = box.left + list.clientLeft + list.clientWidth - parseFloat(style.paddingRight)
      const metas = [...list.querySelectorAll('.saga-meta')].map(meta => meta.getBoundingClientRect().right)
      const tabs = document.querySelector('.tabs, .tab-menu')!.getBoundingClientRect()
      const bar = document.querySelector('.top')!.getBoundingClientRect()
      const title = document.querySelector<HTMLElement>('[role="dialog"] input.input')!.getBoundingClientRect()
      const sheet = document.querySelector('[role="dialog"]')!.getBoundingClientRect()

      return { contentRight, metas, listRight: box.right, titleRight: title.right, sheetTop: sheet.top, tabsBottom: tabs.bottom, barBottom: bar.bottom, scrolls: list.scrollHeight > list.clientHeight }
    })

    expect(layout.scrolls).toBe(true)
    expect(layout.metas).toHaveLength(9)
    for (const right of layout.metas) expect(right).toBeLessThanOrEqual(layout.contentRight + 0.5)
    expect(layout.listRight).toBeLessThanOrEqual(layout.titleRight + 0.5)
    expect(layout.sheetTop).toBeGreaterThanOrEqual(layout.tabsBottom)
    // Below 1180 px the compact top bar's HUD row is cleared too (criterion 5).
    if (width < 1180) expect(layout.sheetTop).toBeGreaterThanOrEqual(layout.barBottom)
    await page.keyboard.press('Escape')
    await expect(dialog()).toBeHidden()
  })
}

test('Part of goes by keys: arrows pick On its own, which hides the sagas, and Space ticks one', async () => {
  await page.locator('.top').getByRole('button', { name: 'New quest' }).click()
  const inSaga = dialog().getByRole('radio', { name: 'In a saga' })
  // With an active saga, the answer still has to be given: In a saga, nothing ticked.
  await expect(inSaga).toBeChecked()
  await inSaga.focus()

  await page.keyboard.press('ArrowLeft')
  await expect(dialog().getByRole('radio', { name: 'On its own' })).toBeChecked()
  await expect(dialog().getByRole('group', { name: 'Sagas' })).toBeHidden()
  await expect(dialog().getByText('It stands alone on the board. Pick In a saga to add it to one.')).toBeVisible()

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  const first = dialog().getByRole('checkbox', { name: /^Saga number 1 / })
  await expect(first).toBeFocused()
  await page.keyboard.press('Space')
  await expect(first).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(dialog()).toBeHidden()
})
