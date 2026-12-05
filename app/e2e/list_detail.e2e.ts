import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { Task } from '../../types'
import { DETAIL_FLOATS_BELOW } from '../renderer/core/constants/constants'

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
  // Last in the list, with Tea-cide's findings to review from its details.
  task({
    id: 'tasted',
    title: 'A quest Tea-cide tasted',
    priority: 'low',
    started: '2026-10-20T09:30:00+02:00',
    helperReports: { 'tea-cide': { state: 'reported', at: '2026-10-20T10:00:00+02:00', round: 1, notes: [{ kind: 'finding', text: 'The chip sits on the sky.', severity: 'low' }] } },
  }),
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
    // The way back is a chip inside the details, a full target, never a
    // small link bare on the sky above them.
    const back = page.locator('.ld-detail .detail-back')
    await expect(back).toBeVisible()
    await expect(page.locator('.detail-back')).toHaveCount(1)
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(32)
    await back.click()

    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(page.locator(item).nth(1)).toBeVisible()
  })
}

for (const { name, hash, item, title } of PAGES) {
  test(`at 760 px on ${name}, Escape leaves the details page for the list`, async () => {
    await sizeTo(760)
    const { name: picked } = await pickSecond(hash, item, title)
    await expect(page.locator('.ld-detail')).toContainText(picked)

    await page.keyboard.press('Escape')

    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(page.locator(item).nth(1)).toBeFocused()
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

const isFocusInDetails = () => page.evaluate(() => document.activeElement?.closest('.ld-detail') != null)

// Opens the page at the top of its list, focuses the third row and presses
// Enter on it, as someone using the keyboard would. Gives back the row and
// its title.
const openByKeys = async (hash: string, item: string, title: string | null) => {
  await page.evaluate(h => {
    window.location.hash = h
  }, hash)
  await page.locator('.main').evaluate(main => main.scrollTo(0, 0))
  const row = page.locator(item).nth(2)
  const name = (await (title === null ? row : row.locator(title)).textContent())!.replace('★', '').trim()
  await row.focus()
  const scrolled = () => page.locator('.main').evaluate(main => main.scrollTop)
  const before = await scrolled()
  await page.keyboard.press('Enter')
  // Focus moves without scrolling the page, which would hide the tabs.
  await expect.poll(isFocusInDetails).toBe(true)
  expect(await scrolled()).toBe(before)

  return { row, name }
}

for (const width of [1440, 1100]) {
  for (const { name, hash, item, title } of PAGES) {
    test(`at ${width} px on ${name}, Enter on a row takes focus into its details, and Escape brings it back to the row`, async () => {
      await sizeTo(width)
      const { row, name: picked } = await openByKeys(hash, item, title)

      await expect(page.locator('.ld-detail')).toContainText(picked)
      await expect.poll(isFocusInDetails).toBe(true)

      await page.keyboard.press('Escape')

      await expect(row).toBeFocused()
    })
  }
}

// Each page's text field in the details and their title, where they aren't
// Home's and Quests' (the description box, and the title's .d-title). Plan's
// pane has no text box but its add-tag field, and its title is the plain
// heading in the pane's head. Kept by page name, so PAGES needs no change for
// a page to take part.
const DETAIL_PARTS: Record<string, { textField: string; title: string }> = {
  'Plan backlog': { textField: '.pl-pane input.input', title: '.pl-pane-head h2' },
  'Plan board': { textField: '.pl-pane input.input', title: '.pl-pane-head h2' },
}
const detailPartsOf = (name: string) => DETAIL_PARTS[name] ?? { textField: 'textarea', title: '.d-title' }

// Presses Tab until focus is on what matches the selector inside the details.
const tabTo = async (selector: string) => {
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(s => document.activeElement?.closest('.ld-detail') != null && document.activeElement.matches(s), selector)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`Tab never reached ${selector} in the details`)
}

for (const width of [1440, 1100]) {
  for (const { name, hash, item, title } of PAGES) {
    for (const control of ['select', 'button']) {
      test(`at ${width} px on ${name}, Esc on a ${control} in the details leaves them, as it does from anywhere but a text field`, async () => {
        await sizeTo(width)
        const { row } = await openByKeys(hash, item, title)
        await tabTo(control)

        await page.keyboard.press('Escape')

        // Beside the list the details stay and focus goes back to the row,
        // from a select and a button alike; over it they close.
        if (width < DETAIL_FLOATS_BELOW) await expect(page.locator('.ld-detail')).toHaveCount(0)
        else await expect(page.locator('.ld-detail')).toHaveCount(1)
        await expect(row).toBeFocused()
      })
    }

    test(`at ${width} px on ${name}, Esc in a text field in the details goes to their title, and a second Esc leaves them`, async () => {
      await sizeTo(width)
      const parts = detailPartsOf(name)
      const { row } = await openByKeys(hash, item, title)
      await tabTo(parts.textField)

      await page.keyboard.press('Escape')

      await expect(page.locator(`.ld-detail ${parts.title}`)).toBeFocused()

      await page.keyboard.press('Escape')

      if (width < DETAIL_FLOATS_BELOW) await expect(page.locator('.ld-detail')).toHaveCount(0)
      await expect(row).toBeFocused()
    })
  }
}

// A resize that shuts the details with focus in them leaves it on the picked
// row, as a close does, never on the page; the next Tab goes on from there.
for (const { name, hash, item, title } of PAGES) {
  test(`on ${name}, a quest opened by keyboard at 1440 px keeps focus on its row when the window narrows to 1100 px and the details shut`, async () => {
    await sizeTo(1440)
    const { row } = await openByKeys(hash, item, title)

    await sizeTo(1100)

    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(row).toBeFocused()
  })

  test(`on ${name}, a quest opened by keyboard at 1100 px keeps focus in its details at 1440 px, and on its row back at 1100 px`, async () => {
    await sizeTo(1100)
    const { row } = await openByKeys(hash, item, title)

    await sizeTo(1440)
    await expect.poll(isFocusInDetails).toBe(true)

    await sizeTo(1100)
    await expect(page.locator('.ld-detail')).toHaveCount(0)
    await expect(row).toBeFocused()
  })
}

// Picked with the mouse, the row had focus and the list turns inert under the
// floating details; focus goes to their title, with no ring and no scroll,
// so the next Tab is in the details rather than back at the realms.
for (const width of [1100, 900]) {
  for (const { name, hash, item, title } of PAGES) {
    test(`at ${width} px on ${name}, a quest picked with the mouse takes focus to the floating details' title, with no ring and no scroll`, async () => {
      await sizeTo(width)
      await page.evaluate(h => {
        window.location.hash = h
      }, hash)
      await page.locator('.main').evaluate(main => main.scrollTo(0, 0))
      const picked = page.locator(item).nth(1)
      const quest = (await (title === null ? picked : picked.locator(title)).textContent())!.replace('★', '').trim()
      const scrolled = () => page.locator('.main').evaluate(main => main.scrollTop)
      // The click scrolls the row into view first; what's measured is after it.
      await picked.scrollIntoViewIfNeeded()
      const before = await scrolled()
      await picked.click()

      await expect(page.locator('.ld.floating .ld-detail')).toContainText(quest)
      const heading = page.locator(`.ld-detail ${detailPartsOf(name).title}`)
      await expect(heading).toBeFocused()
      expect(await heading.evaluate(h => h.matches(':focus-visible'))).toBe(false)
      expect(await scrolled()).toBe(before)

      await page.keyboard.press('Tab')
      await expect.poll(isFocusInDetails).toBe(true)

      await page.locator('.ld-detail .detail-close').click()
      await expect(page.locator('.ld-detail')).toHaveCount(0)
      await expect(picked).toBeFocused()
    })
  }
}

for (const width of [1100, 900]) {
  for (const { name, hash, item, title } of PAGES) {
    test(`at ${width} px on ${name}, Tab from the floating details never lands on a row hidden under them`, async () => {
      await sizeTo(width)
      const { row, name: picked } = await openByKeys(hash, item, title)
      await expect(page.locator('.ld.floating .ld-detail')).toContainText(picked)
      await expect.poll(isFocusInDetails).toBe(true)

      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab')
        const under = await page.evaluate(() => {
          const sheet = document.querySelector('.ld.floating .ld-detail')
          const focused = document.activeElement
          // Past the last stop focus leaves the page for a moment, on the body.
          if (sheet === null || focused === null || focused === document.body || sheet.contains(focused)) return null
          const a = sheet.getBoundingClientRect()
          const b = focused.getBoundingClientRect()
          const isOver = b.width > 0 && b.height > 0 && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top

          return isOver ? `${focused.tagName}.${focused.className} "${focused.textContent?.trim().slice(0, 40)}"` : null
        })
        expect(under, `Tab ${i + 1}`).toBeNull()
      }

      await page.keyboard.press('Escape')
      await expect(page.locator('.ld-detail')).toHaveCount(0)
      await expect(row).toBeFocused()
    })
  }
}

test('at 1100 px, a press on the list behind the floating details closes them', async () => {
  await sizeTo(1100)
  const { name: picked } = await pickSecond('#/quests', '.qrow-open', '.qc-title')
  await expect(page.locator('.ld.floating .ld-detail')).toContainText(picked)
  await expect(page.locator('.ld-list')).toHaveJSProperty('inert', true)

  // The list's left edge, which the details don't cover, halfway down the window.
  const list = (await page.locator('.ld-list').boundingBox())!
  const y = await page.evaluate(() => window.innerHeight / 2)
  await page.mouse.click(list.x + 40, y)

  await expect(page.locator('.ld-detail')).toHaveCount(0)
  await expect(page.locator('.ld-list')).toHaveJSProperty('inert', false)
})

// The taste sheet is drawn from the details: shut on the resize, they'd take
// it with them and focus would fall to the page.
test('a taste sheet opened from the details at 1440 px stays open at 1100 px, over the details still open, with focus in it', async () => {
  await sizeTo(1440)
  await page.evaluate(() => {
    window.location.hash = '#/quests'
  })
  await page.locator('.qrow-open', { hasText: 'A quest Tea-cide tasted' }).click()
  const review = page.locator('.ld-detail').getByRole('button', { name: 'Review findings' })
  await review.click()
  const sheet = page.getByRole('dialog', { name: 'Tea-cide’s findings' })
  await expect(sheet).toBeVisible()

  await sizeTo(1100)
  await expect(sheet).toBeVisible()
  await expect(page.locator('.ld.floating .ld-detail')).toContainText('A quest Tea-cide tasted')
  expect(await sheet.evaluate(box => box.contains(document.activeElement))).toBe(true)

  // Esc giving focus back to Review findings is #58's, covered by its taste-sheet test.
  await sheet.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(sheet).toHaveCount(0)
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
