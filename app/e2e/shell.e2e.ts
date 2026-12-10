import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord, Task } from '../../types'
import { TITLE_BAR_PX } from '../shared/window_chrome'

import { drawnFaces } from './rendered_fonts'

const APP = join(__dirname, '..')
const KEY = 'demo-abc123'
const SHOTS = process.env.QUEUE_TEA_SHOTS

let home: string
let file: string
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

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}
const stored = async (id: string) => (JSON.parse(await readFile(file, 'utf8')) as ProjectRecord).tasks.find(t => t.id === id)!
// The record with Mend the gate in hand, and enough quests behind it that the
// page scrolls, so a key that scrolls it shows.
const withQuestInHand = (record: ProjectRecord): ProjectRecord => ({
  ...record,
  tasks: [
    ...record.tasks.map(t => (t.id === 'one' ? { ...t, state: 'current' as const, started: '2026-10-20T10:00:00+02:00' } : t)),
    ...Array.from({ length: 40 }, (_, at) => task({ id: `extra-${at}`, title: `Sweep the hall ${at + 1}`, priority: 'low' })),
  ],
})
const palette = () => page.getByRole('dialog', { name: 'Command palette' })
const resize = async (width: number, height: number) => {
  await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size.width, size.height), { width, height })
  await page.waitForFunction(w => window.innerWidth === w, width)
}
// The strip the window drags by, and anything you could press that sits under
// it, which would never get its click.
const titleStrip = () =>
  page.evaluate(() => {
    const strip = document.querySelector<HTMLElement>('[data-testid="title-bar"]')!
    const box = strip.getBoundingClientRect()
    const pressable = [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex], [role="button"], [role="tab"]')]
      .filter(element => {
        const rect = element.getBoundingClientRect()

        return rect.width > 0 && rect.height > 0 && rect.top < box.bottom
      })
      .map(element => element.getAttribute('aria-label') ?? element.textContent?.trim() ?? element.tagName)

    return { top: box.top, left: box.left, width: box.width, height: box.height, windowWidth: window.innerWidth, region: getComputedStyle(strip).getPropertyValue('-webkit-app-region'), pressable }
  })
const expectStripClear = async () => {
  const strip = await titleStrip()

  expect(strip).toEqual({ top: 0, left: 0, width: strip.windowWidth, height: TITLE_BAR_PX, windowWidth: strip.windowWidth, region: 'drag', pressable: [] })
}
// A menu item, clicked as the mouse would.
const clickMenu = (top: string, label: string) =>
  app.evaluate(({ BrowserWindow, Menu }, path) => {
    const menu = Menu.getApplicationMenu()!.items.find(item => item.label === path.top)!.submenu!
    menu.items.find(item => item.label === path.label)!.click(undefined, BrowserWindow.getAllWindows()[0], undefined)
  }, { top, label })

test.beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-shell-')))
  file = join(home, '.queue-tea/projects', `${KEY}.json`)
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  const seed: ProjectRecord = {
    version: 1,
    project: { name: 'Demo realm', path: '/p/demo' },
    docsLogPath: null,
    playNext: null,
    feature: null,
    tasks: [task({ id: 'one', title: 'Mend the gate', priority: 'high' }), task({ id: 'two', title: 'Feed the dragon', priority: 'low' })],
    unassignedMinutesByDay: {},
    requests: [],
  }
  await writeFile(file, JSON.stringify(seed, null, 2))
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await expect(page.getByRole('button', { name: 'Start ★ Mend the gate', exact: true })).toBeVisible()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

test('⌘K opens the palette within 100 ms', async () => {
  const opened = await page.evaluate(
    () =>
      new Promise<number>(done => {
        const started = performance.now()
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, cancelable: true }))
        const look = () => (document.querySelector('[role="combobox"]') === null ? requestAnimationFrame(look) : done(performance.now() - started))
        look()
      }),
  )

  expect(opened).toBeLessThan(100)
  await expect(palette()).toBeVisible()
  await shot('palette')
  await page.keyboard.press('Escape')
})

test('typing finds a quest, and Return opens it on the board with no wait', async () => {
  await page.keyboard.press('Meta+k')
  await page.keyboard.type('feed')
  await page.keyboard.press('Enter')

  await expect(palette()).toBeHidden()
  await expect(page.locator('.qrow.sel .qc-title')).toHaveText('Feed the dragon')
})

test('a key pressed straight after the palette closes reaches the board', async () => {
  await page.keyboard.press('Meta+k')
  await page.keyboard.type('feed')
  await page.keyboard.press('Enter')
  await page.keyboard.press('2')

  await expect.poll(async () => (await stored('two')).priority).toBe('high')
})

test('what can\'t run stays dim, and Return leaves it open', async () => {
  await page.keyboard.press('Meta+k')
  await page.keyboard.type('back to the board')

  await expect(page.getByRole('option', { name: /No quest is active/ })).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Enter')
  await expect(palette()).toBeVisible()
  await page.keyboard.press('Escape')
})

test("the palette, opened on Home with nothing focused, puts focus on Home's own heading when it closes, never the quest's title", async () => {
  const was = await page.evaluate(() => window.location.hash)
  await page.evaluate(() => {
    window.location.hash = '#/home'
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
  await page.keyboard.press('Meta+k')
  await expect(palette()).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(palette()).toBeHidden()
  // Home's heading is read out, not drawn: the details' title beside the list
  // names a quest, not the page.
  const heading = page.getByRole('heading', { name: 'Home', level: 1 })
  await expect(heading).toBeFocused()
  expect(await heading.evaluate(h => h.closest('.ld-detail') === null && getComputedStyle(h).clipPath === 'inset(50%)')).toBe(true)
  await page.evaluate(h => {
    window.location.hash = h
  }, was)
})

test('the menu bar is the real one, and its items reach the window', async () => {
  await clickMenu('File', 'New quest')

  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')

  await clickMenu('View', 'Command palette')
  await expect(palette()).toBeVisible()
  await page.keyboard.press('Escape')
})

test('a letter typed in a field stays a letter, though the menu shows it', async () => {
  await page.keyboard.press('Meta+n')
  const title = page.getByRole('dialog').getByLabel('Title *')

  await title.pressSequentially('sdbkxy')

  await expect(title).toHaveValue('sdbkxy')
  await page.keyboard.press('Escape')
})

// Where focus is after each of `count` presses of `key`: true while it stays
// inside the open dialog.
const tabsStayInDialog = async (key: 'Tab' | 'Shift+Tab', count: number) => {
  const inside: boolean[] = []
  for (let i = 0; i < count; i += 1) {
    await page.keyboard.press(key)
    inside.push(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') != null))
  }

  return inside
}
const focusedName = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim() ?? '')

test('New quest, opened by keyboard, keeps Tab and Shift+Tab inside it, and Esc gives focus back to its button', async () => {
  const newQuest = page.locator('.top').getByRole('button', { name: 'New quest' })
  await newQuest.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()

  expect(await tabsStayInDialog('Tab', 25)).toEqual(Array(25).fill(true))
  expect(await tabsStayInDialog('Shift+Tab', 25)).toEqual(Array(25).fill(true))
  await shot('new-quest-tabbed')
  await page.keyboard.press('Escape')

  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(newQuest).toBeFocused()
})

test('New quest, submitted empty from its button, puts focus on the Title field', async () => {
  await page.locator('.top').getByRole('button', { name: 'New quest' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Add to the board' }).focus()
  await page.keyboard.press('Enter')

  await expect(sheet.getByLabel('Title *')).toBeFocused()
  await expect(sheet.getByText('Title is required.')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('Seal, opened from the details by keyboard, keeps focus inside it, and Esc gives it back to Seal…', async () => {
  await page.goto(page.url().replace(/#.*$/, '#/quests'))
  await page.locator('.qrow-open').first().click()
  const seal = page.locator('.detail').getByRole('button', { name: 'Seal…' })
  await seal.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Seal…' })).toBeVisible()

  expect(await tabsStayInDialog('Tab', 25)).toEqual(Array(25).fill(true))
  expect(await tabsStayInDialog('Shift+Tab', 25)).toEqual(Array(25).fill(true))
  await page.keyboard.press('Escape')

  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(seal).toBeFocused()
  expect(await focusedName()).toBe('Seal…')
})

test('the window drags from a strip across its top, with nothing to press under it, and a dialog stays clear of it', async () => {
  await expectStripClear()

  await page.locator('.top').getByRole('button', { name: 'New quest' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectStripClear()
  await page.keyboard.press('Escape')
})

test('the HUD row drags the window between its chips, and each chip stays pressable', async () => {
  const regions = await page.evaluate(() => {
    const hud = document.querySelector<HTMLElement>('.top > .hud')!
    const chips = [...hud.children].map(chip => getComputedStyle(chip).getPropertyValue('-webkit-app-region'))
    return { row: getComputedStyle(hud).getPropertyValue('-webkit-app-region'), chips: [...new Set(chips)] }
  })

  expect(regions).toEqual({ row: 'drag', chips: ['no-drag'] })
})

test("the HUD's level badge draws its figures from Nunito Sans", async () => {
  // Marcellus draws 1 as I and 0 as O. Every record here reads, so the badge
  // always has a level to show.
  await expect(page.locator('.hud .lvl-badge')).toHaveText(/\d/)
  const faces = await drawnFaces(page, '.hud .lvl-badge')

  expect(faces.figures).toBeGreaterThan(0)
  expect(faces.body).toBeGreaterThanOrEqual(faces.figures)
})

test('below 1180 px the detail floats over the list, and closes', async () => {
  await resize(1000, 700)
  await expect(page.locator('.detail')).toBeHidden()

  await page.locator('.qrow-open').first().click()

  await expect(page.locator('.quests.floating .detail')).toBeVisible()
  await page.waitForTimeout(100)
  await shot('narrow-floating')
  await expectStripClear()
  await page.getByRole('button', { name: 'Close the quest details' }).click()
  await expect(page.locator('.detail')).toBeHidden()
})

// The top bar below 1,180 px: how tall it is, whether its chips share one row,
// any chip whose words are cut short, and the GitHub chip's words.
const topBar = () =>
  page.evaluate(() => {
    const top = document.querySelector<HTMLElement>('.top')!.getBoundingClientRect()
    const chips = [...document.querySelectorAll<HTMLElement>('.top > .hud > .hud-chip')]
    const words = [...document.querySelectorAll<HTMLElement>('.top > .hud > .hud-chip :is(b, .hud-sub)')].filter(word => word.offsetWidth > 0)

    return {
      height: Math.round(top.height),
      rows: new Set(chips.map(chip => Math.round(chip.getBoundingClientRect().top))).size,
      chips: chips.length,
      clipped: words.filter(word => word.scrollWidth > word.clientWidth + 1).map(word => word.textContent),
      github: document.querySelector<HTMLElement>('.top .gh-chip')?.innerText.trim() ?? null,
      isDialShown: document.querySelector('.top > .dial') !== null,
    }
  })

for (const width of [1100, 900, 760]) {
  test(`at ${width} px the top bar is two short rows: the HUD keeps to one, cuts no words short and GitHub says what it does`, async () => {
    await resize(width, 700)
    const bar = await topBar()

    expect(bar.chips).toBeGreaterThan(2)
    expect(bar).toEqual({ ...bar, rows: 1, clipped: [], github: 'Connect GitHub', isDialShown: false })
    expect(bar.height).toBeLessThanOrEqual(140)
    await expect(page.getByRole('button', { name: 'Sky: follows your clock. Change it' })).toBeVisible()
  })
}

test('below 1180 px the sky is one button: its popover holds the five skies, Esc closes it and gives focus back', async () => {
  await resize(1000, 700)
  const button = page.getByRole('button', { name: 'Sky: follows your clock. Change it' })
  await button.focus()
  await page.keyboard.press('Enter')

  await expect(button).toHaveAttribute('aria-expanded', 'true')
  const dial = page.getByRole('group', { name: 'Sky' })
  await expect(dial.getByRole('button')).toHaveCount(5)
  await expect(dial.getByRole('button', { name: 'Follow my clock' })).toBeFocused()
  await expect(dial).toContainText('Sky follows your clock')

  await page.keyboard.press('Escape')
  await expect(dial).toBeHidden()
  await expect(button).toBeFocused()

  await button.click()
  await dial.getByRole('button', { name: 'Night sky' }).click()
  await expect(page.getByRole('button', { name: 'Sky: fixed to night. Change it' })).toBeVisible()
  await expect(dial).toContainText('Sky fixed to night')
  await page.locator('.page-h h1').click()
  await expect(dial).toBeHidden()

  await page.getByRole('button', { name: 'Sky: fixed to night. Change it' }).click()
  await page.getByRole('group', { name: 'Sky' }).getByRole('button', { name: 'Follow my clock' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'Sky' })).toBeHidden()
})

// Keys pressed in the open popover are its own (#59, X1 of pass 11): before,
// ↓ picked the next row behind it, b put the quest in hand back and p opened
// Part of.
test('below 1180 px keys pressed in the open sky popover stay in it: ↓, b and p do nothing to the page', async () => {
  await resize(1000, 700)
  const seed = await readFile(file, 'utf8')
  const record = JSON.parse(seed) as ProjectRecord
  await writeFile(file, JSON.stringify(withQuestInHand(record), null, 2))
  await page.evaluate(() => {
    window.location.hash = '#/quests'
  })
  await expect(page.locator('.aq-title').first()).toHaveText('Mend the gate')
  await page.getByRole('button', { name: /^Feed the dragon/ }).first().click()
  await expect(page.locator('.detail')).toContainText('Feed the dragon')
  const main = page.locator('.main')
  expect(await main.evaluate(m => m.scrollHeight > m.clientHeight)).toBe(true)
  const scrolled = await main.evaluate(m => m.scrollTop)

  const button = page.getByRole('button', { name: /^Sky: / })
  await button.click()
  const dial = page.getByRole('group', { name: 'Sky' })
  const sky = (name: string) => dial.getByRole('button', { name })
  await expect(sky('Follow my clock')).toBeFocused()
  // The arrows move between the skies, and wrap.
  await page.keyboard.press('ArrowRight')
  await expect(sky('Morning sky')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(sky('Day sky')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  await expect(sky('Follow my clock')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(sky('Night sky')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(sky('Follow my clock')).toBeFocused()

  // PageDown and PageUp don't scroll the page behind, which closed the popover
  // and dropped focus to the page (Y2 of pass 12), on a sky or on the sky
  // button itself.
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await page.waitForTimeout(300)
  await expect(sky('Follow my clock')).toBeFocused()
  expect(await main.evaluate(m => m.scrollTop)).toBe(scrolled)
  await page.keyboard.press('Shift+Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageUp')
  await page.waitForTimeout(300)
  await expect(button).toBeFocused()
  await expect(dial).toBeVisible()
  expect(await main.evaluate(m => m.scrollTop)).toBe(scrolled)
  await page.keyboard.press('Tab')
  await expect(sky('Follow my clock')).toBeFocused()

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('b')
  await page.keyboard.press('p')
  await page.waitForTimeout(500)

  await expect(dial).toBeVisible()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.detail')).toContainText('Feed the dragon')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await stored('one')).state).toBe('current')
  await expect(page.locator('.aq-title').first()).toHaveText('Mend the gate')

  // Esc closes it onto its button; the details behind stay open.
  await page.keyboard.press('Escape')
  await expect(dial).toBeHidden()
  await expect(button).toBeFocused()
  await expect(page.locator('.detail')).toContainText('Feed the dragon')

  await page.getByRole('button', { name: 'Close the quest details' }).click()
  await writeFile(file, seed)
  await expect(page.locator('.aq-title')).toHaveCount(0)
})

// The menu has the same rule as the sky popover: PageDown and PageUp pressed
// in it don't scroll the page behind (Y2 of pass 12).
test("PageDown and PageUp pressed in the quest in hand's More menu don't scroll the page behind", async () => {
  await resize(1000, 700)
  const seed = await readFile(file, 'utf8')
  await writeFile(file, JSON.stringify(withQuestInHand(JSON.parse(seed) as ProjectRecord), null, 2))
  await page.evaluate(() => {
    window.location.hash = '#/quests'
  })
  await expect(page.locator('.aq-title').first()).toHaveText('Mend the gate')
  const main = page.locator('.main')
  expect(await main.evaluate(m => m.scrollHeight > m.clientHeight)).toBe(true)
  const scrolled = await main.evaluate(m => m.scrollTop)

  const more = page.getByRole('button', { name: 'More', exact: true })
  await more.click()
  const first = page.getByRole('menu').getByRole('menuitem').first()
  await expect(first).toBeFocused()
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageUp')
  await page.waitForTimeout(300)
  await expect(first).toBeFocused()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  expect(await main.evaluate(m => m.scrollTop)).toBe(scrolled)

  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await writeFile(file, seed)
  await expect(page.locator('.aq-title')).toHaveCount(0)
})

// Below 1180 px a sheet starts under the whole top bar, the HUD's row too
// (design.md M5, criterion 5; X6 of pass 11). Wider, the scrim keeps its top.
for (const [width, height] of [
  [1100, 600],
  [900, 600],
  [760, 600],
] as const) {
  test(`at ${width} × ${height} a sheet starts below the compact top bar`, async () => {
    await resize(width, height)
    await page.locator('.top').getByRole('button', { name: 'New quest' }).click()
    const sheet = page.getByRole('dialog', { name: 'New quest' })
    await expect(sheet).toBeVisible()

    const bar = await page.locator('.top').boundingBox()
    const hud = await page.locator('.top > .hud').boundingBox()
    const box = await sheet.boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height)
    expect(box!.y).toBeGreaterThanOrEqual(hud!.y + hud!.height)

    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
  })
}

// The scrim's own top, before a sheet in it places itself: 72 px for the tabs
// at 1,440, and under the whole top bar below 1,180.
const scrimTop = () =>
  page.evaluate(() => {
    const probe = document.createElement('div')
    probe.className = 'scrim'
    probe.style.visibility = 'hidden'
    document.querySelector('[data-testid="root"]')!.append(probe)
    const top = getComputedStyle(probe).paddingTop
    probe.remove()

    return { top, bar: Math.round(document.querySelector('.top')!.getBoundingClientRect().bottom) }
  })

test('at 1440 px the scrim keeps its 72 px top; below 1180 px it starts under the top bar', async () => {
  await resize(1440, 900)
  expect((await scrimTop()).top).toBe('72px')

  await resize(1000, 700)
  const compact = await scrimTop()
  expect(parseFloat(compact.top)).toBe(compact.bar + 12)
})

test('at 1180 px and wider the dial stays whole in the top bar, with no sky button', async () => {
  await resize(1200, 700)

  await expect(page.getByRole('group', { name: 'Sky' })).toBeVisible()
  await expect(page.locator('.sky-btn')).toHaveCount(0)
})

// Floating, the details start under the top bar, never over the HUD's row.
for (const width of [1100, 900]) {
  test(`at ${width} px the floating details start below the HUD`, async () => {
    await resize(width, 700)
    await page.locator('.qrow-open').first().click()
    await expect(page.locator('.ld.floating .ld-detail')).toBeVisible()

    const hud = await page.locator('.top > .hud').boundingBox()
    const details = await page.locator('.ld.floating .ld-detail').boundingBox()
    expect(details!.y).toBeGreaterThanOrEqual(hud!.y + hud!.height)

    await page.getByRole('button', { name: 'Close the quest details' }).click()
    await expect(page.locator('.detail')).toBeHidden()
  })
}

test('below 900 px the sidebar goes, the tabs are a menu and the detail is a page', async () => {
  await resize(760, 600)

  await expect(page.getByRole('navigation', { name: 'Realms' })).toBeHidden()
  await expect(page.getByRole('combobox', { name: 'Go to a section' })).toBeVisible()
  await page.waitForTimeout(100)
  await shot('narrow-list')
  await expectStripClear()

  await page.locator('.qrow-open').first().click()
  await expect(page.locator('.detail')).toBeVisible()
  await expect(page.locator('.qlist')).toBeHidden()
  await shot('narrow-detail')

  await page.getByRole('button', { name: 'Back to Quests' }).click()
  await expect(page.locator('.qlist')).toBeVisible()
})

test('below 900 px Home stacks, and every section stays reachable', async () => {
  await page.getByRole('combobox', { name: 'Go to a section' }).selectOption('/home')

  await expect(page.getByRole('heading', { name: /'s quests$/ })).toBeVisible()
  await page.waitForTimeout(100)
  await shot('narrow-home')
  await page.getByRole('combobox', { name: 'Go to a section' }).selectOption('/quests')
  await expect(page.locator('.qlist')).toBeVisible()
})

test('below 900 px the realms come back as an overlay', async () => {
  await page.getByRole('button', { name: 'Show the realms' }).click()

  await expect(page.getByRole('navigation', { name: 'Realms' })).toBeVisible()
  await page.waitForTimeout(100)
  await shot('narrow-realms')
  await expectStripClear()
  await page.getByRole('button', { name: /^Demo realm/ }).click()
  await expect(page.getByRole('navigation', { name: 'Realms' })).toBeHidden()
})

test('the window can\'t go below 720 × 560', async () => {
  const size = await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    window.setContentSize(300, 200)

    return window.getContentSize()
  })

  expect(size[0]).toBeGreaterThanOrEqual(720)
  expect(size[1]).toBeGreaterThanOrEqual(530)
})
