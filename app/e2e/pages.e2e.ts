import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord, Task } from '../../types'

import { drawnFaces } from './rendered_fonts'
import { openInMissionControl } from './mission'

const APP = join(__dirname, '..')
const SHOTS = process.env.QUEUE_TEA_SHOTS
const DAY_MS = 86_400_000

let home: string
let app: ElectronApplication
let page: Page

const LONG_REALM = 'gamma, the realm with the longest name'

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const TODAY = iso(Date.now() - new Date().getTimezoneOffset() * 60_000)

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

const record = (name: string, tasks: Task[], unassigned: Record<string, number> = {}): ProjectRecord => ({
  version: 1,
  project: { name, path: `/p/${name}` },
  docsLogPath: null,
  playNext: null,
  feature: null,
  tasks,
  unassignedMinutesByDay: unassigned,
  requests: [],
})

const won = (id: string, title: string, day: string, over: Partial<Task> = {}): Task =>
  task({ id, title, state: 'done', finished: `${day}T12:00:00+01:00`, difficulty: { expected: 'medium', actual: 'hard' }, minutesByDay: { [day]: 45 }, ...over })

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`) })
}

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-pages-'))
  const folder = join(home, '.queue-tea/projects')
  await mkdir(folder, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(
    join(folder, 'alpha-abc123.json'),
    JSON.stringify(
      record(
        'alpha',
        [
          won('a1', 'Won this week', TODAY),
          won('a2', 'Won last week', iso(Date.parse(TODAY) - 7 * DAY_MS), { priority: 'urgent', difficulty: { expected: 'hard', actual: 'hard' } }),
          task({ id: 'a3', title: 'The boss', state: 'current', priority: 'urgent', minutesByDay: { [TODAY]: 20 } }),
          task({ id: 'a4', title: 'Fix the documentation that explains how a realm reads its quests', due: TODAY }),
        ],
        { [TODAY]: 30 },
      ),
    ),
  )
  await writeFile(join(folder, 'beta-def456.json'), JSON.stringify(record('beta', [task({ id: 'b1', title: 'Nothing won here' })])))
  await writeFile(join(folder, 'broken-fed321.json'), '{ not json')
  await writeFile(join(home, '.queue-tea/sessions/s-1.json'), JSON.stringify({ id: 's-1', projectPath: '/p/alpha', recordFile: 'x', currentTaskId: 'a3', isTurnRunning: false, cup: { mood: 'idle', line: '' }, allowance: { percent: 62, resetsAt: null }, options: { idleGapMinutes: 15, freshAtTokens: 100000, handoffAtPercent: 90, checkTimeoutSeconds: 10 }, heartbeat: Date.now(), startedAt: Date.now() }))

  await openInMissionControl(home)
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await page.getByRole('button', { name: /^alpha/ }).click()
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

test('Chronicle shows the week, and goes back to the last', async () => {
  await page.keyboard.press('Meta+7')

  await expect(page.getByRole('heading', { name: 'Chronicle' })).toBeVisible()
  await expect(page.locator('.summary')).toContainText('1 victory')
  await expect(page.locator('.summary')).toContainText('+50 XP')
  await expect(page.locator('.tbl')).toContainText('Won this week')
  await expect(page.locator('.tbl')).not.toContainText('Won last week')
  await page.waitForTimeout(200)
  await shot('chronicle')

  await page.getByRole('button', { name: 'Earlier week' }).click()

  await expect(page.locator('.tbl')).toContainText('Won last week')
  await expect(page.locator('.tbl')).not.toContainText('Won this week')
})

test('All realms is remembered, and says what it left out', async () => {
  await page.getByRole('button', { name: 'All realms' }).click()

  const leftOut = page.getByText("broken's record couldn't be read, so it's left out of these figures.")
  await expect(leftOut).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open broken' })).toBeVisible()
  // The note sits in the panel whose figures it explains, never bare on the sky.
  expect(await leftOut.evaluate(el => el.closest('.panel')?.getAttribute('aria-labelledby') ?? null)).toBe('week-h')
  await expect.poll(async () => JSON.parse(await readFile(join(home, 'user-data/settings.json'), 'utf8')).chronicleScope).toBe('all')
})

test('a row opens with what it took', async () => {
  await page.getByRole('button', { name: 'Open Won last week' }).click()

  await expect(page.getByRole('region', { name: 'Won last week' }).getByRole('button', { name: 'File a follow-up…' })).toBeVisible()
})

test('Chronicle shows mana, today and the boss right now, and the week by quest', async () => {
  await page.getByRole('button', { name: 'This realm', exact: true }).click()
  await page.getByRole('button', { name: 'Later week' }).click()

  await expect(page.getByRole('heading', { name: 'Mana', exact: true })).toBeVisible()
  await expect(page.getByRole('img', { name: '38% of the 5-hour allowance left' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'The boss quest so far' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'By quest' }).getByText('Elsewhere, not on a quest')).toBeVisible()
  await expect(page.locator('.summary')).toContainText('· last week')
  await page.waitForTimeout(200)
  await shot('chronicle-now')
})

test("narrow, the orb still says its figure is what's left", async () => {
  // Beside "62% used", a bare "38%" reads as a second figure for the same thing.
  await sizeTo(1100, 900)
  try {
    const orb = page.locator('.chron-mana .mana-orb')
    const word = orb.locator('.read span')
    await expect(word).toBeVisible()
    await expect(word).toHaveText('left')
    const [inner, outer] = [await word.boundingBox(), await orb.boundingBox()]
    expect(inner!.y + inner!.height).toBeLessThanOrEqual(outer!.y + outer!.height)
    await expect(page.locator('.chron-mana .mana-used')).toHaveText('62% used')
  } finally {
    await sizeTo(1440, 900)
  }
})

test("the Mana card's figure stays on one line in its narrowest card, beside the orb", async () => {
  // At 900 the card is about 220 px wide: "62% used" broke into "62%" over "used".
  await page.evaluate(() => void (window.location.hash = '#/chronicle'))
  try {
    for (const width of [1100, 900, 760]) {
      await sizeTo(width, 900)
      const figure = page.locator('.chron-mana .mana-used')
      await expect(figure).toHaveText('62% used')
      const { lines, right, cardRight } = await figure.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const card = el.closest('.chron-mana')!.getBoundingClientRect()

        return { lines: new Set([...range.getClientRects()].map(r => Math.round(r.top))).size, right: range.getBoundingClientRect().right, cardRight: card.right }
      })
      expect(lines, `lines at ${width}`).toBe(1)
      expect(right, `inside the card at ${width}`).toBeLessThanOrEqual(cardRight)
    }
  } finally {
    await sizeTo(1440, 900)
  }
})

test('every Chronicle card wears the one panel title, at every width', async () => {
  // The Mana cards came over with small uppercase labels; every card now
  // titles itself as the app's other panels do.
  const heads = () =>
    page.locator('main.chron .panel:not(.page-h)').evaluateAll(cards =>
      cards.map(card => {
        const title = card.querySelector(':scope > .sec-row > h2')
        const style = title === null ? null : getComputedStyle(title)

        return { card: card.className, text: title?.textContent ?? null, upper: style?.textTransform ?? null, size: style?.fontSize ?? null, h3: card.querySelector(':scope > h3, :scope > .sec-row > h3') !== null }
      }),
    )
  for (const width of [1440, 900]) {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 900), width)
    await page.waitForFunction(w => window.innerWidth === w, width)
    const found = await heads()
    expect(found.map(h => h.text)).toEqual(['Mana', 'Today', 'The boss quest so far', 'This week', 'Victories this week'])
    for (const head of found) {
      expect(head.h3, head.card).toBe(false)
      expect(head.upper, head.card).toBe('none')
      expect(head.size, head.card).toBe(found[0]!.size)
    }
  }
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 800))
})

test('#/mana opens the Chronicle and leaves no step in the history', async () => {
  await page.evaluate(() => void (window.location.hash = '#/home'))
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeAttached()
  const entries = await page.evaluate(() => window.history.length)
  await page.evaluate(() => void (window.location.hash = '#/mana'))

  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/chronicle')
  await expect(page.locator('header.page-h h1')).toHaveText('Chronicle')
  expect(await page.evaluate(() => window.history.length)).toBe(entries + 1)
  await page.goBack()
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/home')
})

test("titles in Marcellus are never smeared into a bold it doesn't have", async () => {
  // Marcellus is loaded at one weight, so a bold title must not be faked.
  const headings = await page.locator('h1, h2').evaluateAll(els =>
    els.map(el => ({ font: getComputedStyle(el).fontFamily, synth: getComputedStyle(el).fontSynthesisWeight })),
  )
  const titles = headings.filter(h => h.font.includes('Marcellus'))
  expect(titles.length).toBeGreaterThan(0)
  for (const h of titles) expect(h.synth).toBe('none')
})

test('figures read as figures, and native parts follow the night sky', async () => {
  // Marcellus draws 1 as I and 0 as O, so every figure on the Chronicle, in a
  // title or not, must be drawn from Nunito Sans. The HUD's level badge is
  // checked in shell.e2e, where every record reads: here broken's record
  // doesn't, and the badge may have no figures to draw.
  await page.evaluate(() => void (window.location.hash = '#/chronicle'))
  await expect(page.locator('p.big').first()).toBeVisible()
  for (const selector of ['p.big', '.mana-orb .read b']) {
    const faces = await drawnFaces(page, selector)
    expect(faces.figures, selector).toBeGreaterThan(0)
    expect(faces.body, selector).toBeGreaterThanOrEqual(faces.figures)
  }

  await page.getByRole('button', { name: 'Night sky' }).click()
  await expect(page.locator('.rm.t-night')).toHaveCount(1)
  expect(await page.locator('.main').evaluate(el => getComputedStyle(el).colorScheme)).toBe('dark')

  await page.getByRole('button', { name: 'Day sky' }).click()
  await expect(page.locator('.rm.t-day')).toHaveCount(1)
  expect(await page.locator('.main').evaluate(el => getComputedStyle(el).colorScheme)).toBe('light')
  await page.getByRole('button', { name: 'Follow my clock' }).click()
})

test('the Hoard counts every realm that reads', async () => {
  await page.getByRole('link', { name: 'Hoard', exact: true }).click()

  await expect(page.getByText('alpha · 2 victories')).toBeVisible()
  await expect(page.getByText('beta · 0 victories')).toBeVisible()
  await expect(page.getByText('0 gold', { exact: true })).toBeVisible()
  // With broken's record unreadable the total is unknown, not alpha and beta's sum.
  const leftOut = page.getByText("broken's record couldn't be read, so your level, gold and badges can't be counted until it reads.")
  await expect(leftOut).toBeVisible()
  // In "Your hoard", under the rows it explains, never bare on the sky.
  expect(await leftOut.evaluate(el => el.closest('.panel')?.getAttribute('aria-labelledby') ?? null)).toBe('gold-h')
  await expect(page.locator('.gold-big')).toHaveText('Unknown total gold')
  await expect(page.getByText("broken · couldn't be read")).toBeVisible()
  // The dragon's stages: nothing reads as reached. Every stage past the egg
  // wears the locked look, and there is no "you are here".
  await expect(page.locator('.stage-i.locked')).toHaveCount(4)
  await expect(page.locator('.stage-i.now, .stage-i.done')).toHaveCount(0)
  await expect(page.locator('.stages').getByText(/you are here/)).toHaveCount(0)
  for (const tile of await page.locator('.stage-i.locked').all()) {
    expect(Number(await tile.locator('.art').evaluate(el => getComputedStyle(el).opacity))).toBeLessThan(1)
  }
  await expect(page.locator('.hud').getByText('Lv —')).toBeVisible()
  await page.waitForTimeout(200)
  await shot('hoard')
})

test("Plan names the realm it left out, and its link opens that realm's record", async () => {
  await page.evaluate(() => { window.location.hash = '#/plan' })

  const leftOut = page.getByText("broken's record couldn't be read, so it's left out of these figures.")
  await expect(leftOut).toBeVisible()
  await expect(page.getByText(/realms? couldn't be read, so (its|their) quests/)).toHaveCount(0)
  // In its own strip on a panel, never bare on the sky.
  expect(await leftOut.evaluate(el => el.closest('.panel') !== null)).toBe(true)
  await page.getByRole('button', { name: 'Open broken' }).click()

  await expect(page.getByRole('heading', { name: "Couldn't read your task record" })).toBeVisible()
  await page.getByRole('button', { name: /^alpha/ }).click()
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Plan' })).toBeVisible()
})

const showHelpers = async () => {
  await page.evaluate(() => { window.location.hash = '#/home' })
  await page.getByRole('group', { name: 'What the realm shows' }).getByRole('button', { name: 'Companion' }).click()
}

test('the realm shows its helpers, and About copies the way to call one', async () => {
  await showHelpers()

  await expect(page.locator('.rw-helper')).toHaveCount(8)
  await expect(page.locator('.rw-face svg')).toHaveCount(8)
  await shot('helpers')

  await page.getByRole('button', { name: 'More for Tea-DD' }).click()
  await page.getByRole('menuitem', { name: 'About Tea-DD' }).click()
  await shot('helpers-about')
  await page.getByRole('button', { name: 'Copy the @-mention for Tea-DD' }).click()

  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('@queue-tea:tea-dd')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  // The helpers' logos are art bundled from outside the app folder; a quest's helper chips draw them.
  await page.getByRole('button', { name: 'Mission Control' }).click()
  const logos = page.locator('.helper-chip img')
  await expect(logos.first()).toBeVisible()
  for (const img of await logos.all()) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  }
})

// What a helper draws, by its own shapes: the drawing may reach past its box,
// so the box alone can't say. Shapes cut to the cup are left out, being inside it.
const covered = () => page.locator('.rw-helper').evaluateAll(rows => {
  const shapes = rows.flatMap(row => [...row.querySelectorAll('svg.bot :is(path, ellipse, circle, rect)')]).filter(shape => shape.closest('defs, [clip-path]') === null).map(shape => shape.getBoundingClientRect())
  const words = rows.flatMap(row => [...row.querySelectorAll('.rw-name b, .rw-name small, button:not(.rw-call)')])

  return words.filter(word => {
    const box = word.getBoundingClientRect()

    return shapes.some(shape => shape.width > 0 && shape.left < box.right - 1 && shape.right > box.left + 1 && shape.top < box.bottom - 1 && shape.bottom > box.top + 1)
  }).map(word => word.textContent)
})

for (const width of [1440, 900]) {
  test(`no helper covers a name, a state or a button at ${width} px, and they move`, async () => {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 900), width)
    await page.waitForFunction(w => window.innerWidth === w, width)
    await showHelpers()
    if (width === 900) await page.getByRole('combobox', { name: 'What to show' }).selectOption('helpers')
    await expect(page.locator('.rw-helper svg.bot')).toHaveCount(7)

    expect(await covered()).toEqual([])
    const first = page.locator('.rw-helper svg.bot').first()
    const before = await first.locator('[data-part="body"]').getAttribute('transform')
    await expect.poll(() => first.locator('[data-part="body"]').getAttribute('transform')).not.toBe(before)
    expect(await covered()).toEqual([])
    await shot(`helpers-${width}`)
  })
}

// The pointer sweeps the window for most of a second, and this says which
// helpers drew anything differently meanwhile.
const movedUnderPointer = async () => {
  const drawn = () => page.locator('svg.bot').evaluateAll(bots => bots.map(bot => bot.innerHTML))
  const before = await drawn()
  const moved = new Set<number>()
  for (let step = 0; step < 10; step++) {
    await page.mouse.move(200 + step * 70, 700 - step * 60)
    await page.waitForTimeout(80)
    for (const [i, now] of (await drawn()).entries()) if (now !== before[i]) moved.add(i)
  }

  return moved.size
}

test("Calm mode stills every helper, and Tea-cide's on its own page, until it is turned off", async () => {
  const toggle = async (isOn: boolean) => {
    await page.evaluate(() => { window.location.hash = '#/settings' })
    await page.getByRole('switch', { name: 'Calm mode' }).click()
    await expect(page.locator('[data-testid="root"]')).toHaveClass(isOn ? /calm/ : /^(?!.*calm)/)
  }
  const at = async (route: string, helpers: number) => {
    await page.evaluate(to => { window.location.hash = to }, route)
    await expect(page.locator('svg.bot')).toHaveCount(helpers)

    return movedUnderPointer()
  }

  // Up to 1100 px Tea-cide's page shows one pane at a time, and not its helper's.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1440, 900))
  await expect.poll(() => page.evaluate(() => window.innerWidth)).toBe(1440)
  expect(await at('#/tea-cide', 1)).toBe(1)
  await toggle(true)
  try {
    expect(await at('#/home', 7)).toBe(0)
    expect(await at('#/tea-cide', 1)).toBe(0)
  } finally {
    await toggle(false)
  }
  expect(await at('#/home', 7)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Mission Control' }).click()
})

// The pages on the one page header: one header named for the page, at most
// one primary action and that one last, or just before Plan's view switch,
// which is always last, and nothing past the window's right edge when it's
// narrow. Plan's two views each draw it. Home has none.
const HEADED = [
  ['#/hoard', 'Hoard'],
  ['#/settings', 'Settings'],
  ['#/library', 'Library'],
  ['#/chronicle', 'Chronicle'],
  ['#/plan', 'Plan'],
  ['#/plan/board', 'Plan'],
  ['#/calendar', 'Calendar'],
  ['#/notes', 'Notes'],
  ['#/designs', 'Designs'],
  ['#/quests', 'Quests'],
  ['#/branches', 'Branches'],
  ['#/academy', 'Tea-ch’s Academy'],
  ['#/tea-cide', 'Tea-cide'],
] as const

const sizeTo = async (w: number, h: number) => {
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.setContentSize(s.w, s.h), { w, h })
  await page.waitForFunction(width => window.innerWidth === width, w)
}

const checkHeaders = async (isNarrow: boolean) => {
  for (const [hash, name] of HEADED) {
    await page.evaluate(to => void (window.location.hash = to), hash)
    const header = page.locator('header.page-h')
    await expect(header.locator('h1')).toHaveText(name)
    await expect(header).toHaveCount(1)
    const views = header.getByRole('group', { name: 'Plan views' })
    if (name === 'Plan') {
      await expect(views.getByRole('button', { pressed: true })).toHaveText(hash === '#/plan' ? 'Backlog' : 'Board')
      expect(await views.evaluate(el => el.parentElement?.classList.contains('page-h-actions') === true && el.nextElementSibling === null), `${hash}: the view switch is the last action`).toBe(true)
    }
    const primaries = header.locator('.btn.primary')
    expect(await primaries.count(), name).toBeLessThanOrEqual(1)
    if ((await primaries.count()) === 1) {
      const isLast = await primaries.evaluate(el => {
        const next = el.nextElementSibling
        return el.parentElement?.classList.contains('page-h-actions') === true && (next === null || (next.getAttribute('aria-label') === 'Plan views' && next.nextElementSibling === null))
      })
      expect(isLast, `${hash}: the primary is the last action, or just before the view switch`).toBe(true)
    }
    if (!isNarrow) continue
    await page.waitForTimeout(100)
    const over = await page.evaluate(() => {
      const main = document.querySelector('.main')!
      const edge = main.getBoundingClientRect().left + main.clientLeft + main.clientWidth
      return [...document.querySelectorAll('.page-h, .page-h *')].map(el => el.getBoundingClientRect()).filter(box => box.width > 0 && box.right > edge + 0.5).length
    })
    expect(over, `${name} at 760 px`).toBe(0)
  }
  await page.evaluate(() => void (window.location.hash = '#/home'))
  await expect(page.locator('main.home')).toBeVisible()
  await expect(page.locator('header.page-h')).toHaveCount(0)
}

test('the pages with the one header name themselves, keep one primary last, and fit a narrow window', async () => {
  await checkHeaders(false)
  await sizeTo(760, 900)
  try {
    await checkHeaders(true)
  } finally {
    await sizeTo(1440, 900)
  }
})

// Below 1180 px a header's meta wraps rather than ending in "…", so the
// counts it carries are never cut off. The long realm's name runs into every
// page's meta that names the realm.
test('no page header cuts its meta short in a narrower window', async () => {
  const longFile = join(home, '.queue-tea/projects/long-0a0b0c.json')
  await writeFile(longFile, JSON.stringify(record(LONG_REALM, Array.from({ length: 12 }, (_, i) => task({ id: `l${i}`, title: `Long quest ${i}`, ...(i % 2 === 0 ? { points: 3 } : {}) })))))
  await page.getByRole('button', { name: new RegExp(`^${LONG_REALM}`) }).click()
  try {
    for (const width of [1100, 900, 760]) {
      await sizeTo(width, 900)
      const read: string[] = []
      for (const [hash, name] of HEADED) {
        // Replaced, not pushed: the window's history holds only 50 steps.
        await page.evaluate(to => window.location.replace(to), hash)
        await expect(page.locator('header.page-h h1')).toHaveText(name)
        if (hash === '#/plan') await expect(page.locator('header.page-h .page-h-meta [role="status"]')).toBeVisible()
        await page.waitForTimeout(100)
        const metas = await page.locator('header.page-h .page-h-meta').evaluateAll(els =>
          els.filter(el => el.getBoundingClientRect().width > 0).map(el => ({ text: el.textContent ?? '', isCut: el.scrollWidth > el.clientWidth })),
        )
        read.push(...metas.map(m => m.text))
        expect(metas.filter(m => m.isCut).map(m => m.text), `${name} (${hash}) at ${width} px`).toEqual([])
      }
      expect(read.some(text => text.includes(LONG_REALM) && text.includes('effort point')), `Plan's count was read at ${width} px`).toBe(true)
    }
  } finally {
    await sizeTo(1440, 900)
    await page.getByRole('button', { name: /^alpha/ }).click()
    await rm(longFile)
    await expect(page.getByRole('button', { name: new RegExp(`^${LONG_REALM}`) })).toHaveCount(0)
  }
})

test("a longer meta never moves the header's buttons", async () => {
  await sizeTo(920, 900)
  try {
    await page.evaluate(() => void (window.location.hash = '#/chronicle'))
    const all = page.locator('header.page-h').getByRole('button', { name: 'All realms', exact: true })
    // The bar above folds its tabs once it has measured them, which moves the page up.
    let before = await all.boundingBox()
    let still = 0
    await expect.poll(async () => {
      const last = before!.y
      before = await all.boundingBox()
      still = before!.y === last ? still + 1 : 0

      return still
    }, { intervals: [150] }).toBeGreaterThan(5)
    await all.click()
    await expect(page.locator('header.page-h .page-h-meta')).toHaveText('Across all realms')
    const after = await all.boundingBox()
    expect(after!.y).toBeCloseTo(before!.y, 0)
    expect(after!.x).toBeCloseTo(before!.x, 0)
    await page.locator('header.page-h').getByRole('button', { name: 'This realm', exact: true }).click()
  } finally {
    await sizeTo(1440, 900)
  }
})

test("the Calendar is a page of its own, its old link in Plan opens it in place, and New event works there", async () => {
  await page.evaluate(() => void (window.location.hash = '#/home'))
  const before = await page.evaluate(() => window.history.length)
  await page.evaluate(() => void (window.location.hash = '#/plan/calendar'))

  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/calendar')
  expect(await page.evaluate(() => window.history.length)).toBe(before + 1)
  const header = page.locator('header.page-h')
  await expect(header.locator('h1')).toHaveText('Calendar')
  await expect(page.getByRole('group', { name: 'Plan views' })).toHaveCount(0)
  const tab = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Calendar' })
  await expect(tab).toHaveAttribute('aria-current', 'page')
  await header.getByRole('button', { name: 'New event' }).click()
  await page.getByRole('dialog', { name: 'New event' }).getByLabel(/^Title/).fill('Review the parser')
  await page.getByRole('button', { name: 'Add event' }).click()
  await expect(page.getByRole('button', { name: 'Edit Review the parser' })).toBeVisible()

  // The month title is Marcellus, with its year drawn from Nunito Sans.
  await expect(page.locator('.cal-title')).toHaveText(/\d{4}$/)
  const month = await drawnFaces(page, '.cal-title')
  expect(month.body).toBe(month.figures)
  expect(month.title).toBeGreaterThan(0)

  await page.goBack()
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/home')
  await page.evaluate(() => void (window.location.hash = '#/plan'))
  await expect(page.locator('header.page-h').getByRole('group', { name: 'Plan views' }).getByRole('button')).toHaveText(['Backlog', 'Board'])
  await expect(page.locator('header.page-h').getByRole('button', { name: 'New event' })).toHaveCount(0)
})

test('no page scrolls sideways in a narrow window, the XP pearl included', async () => {
  // The pearl only shows while every record reads: put the broken one right.
  await writeFile(join(home, '.queue-tea/projects/broken-fed321.json'), JSON.stringify(record('broken', [])))
  await expect(page.locator('.hud-chip.lvl .pearl')).toBeAttached()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(760, 900))
  await page.waitForFunction(() => window.innerWidth === 760)
  for (const hash of ['#/home', '#/mana', '#/settings', '#/hoard']) {
    await page.evaluate(h => { window.location.hash = h }, hash)
    await page.waitForTimeout(300)
    // Slide the pearl most of the way, as a realm with XP would.
    await page.locator('.hud-chip.lvl .pearl').evaluate((el: HTMLElement) => { el.style.transform = 'translateX(80%)' })
    const main = await page.locator('.main').evaluate(el => ({ scroll: el.scrollWidth, client: el.clientWidth }))
    expect(main.scroll, hash).toBeLessThanOrEqual(main.client)
  }
})

test('on the Plan board every move menu stays inside its card, even narrow', async () => {
  await page.evaluate(() => { window.location.hash = '#/plan/board' })
  await expect(page.getByLabel('Move Fix the documentation that explains how a realm reads its quests to')).toBeVisible()

  for (const width of [1440, 1000, 760]) {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0]!.setContentSize(w, 800), width)
    await page.waitForFunction(w => window.innerWidth === w, width)
    const spill = await page.locator('.pl-card').evaluateAll(cards =>
      cards.flatMap(card => {
        const select = card.querySelector('.pl-card-foot .chip-select')
        if (select === null) return []
        return [select.getBoundingClientRect().right - card.getBoundingClientRect().right]
      }),
    )
    expect(spill.length).toBeGreaterThan(0)
    expect(Math.max(...spill), `at ${width} px`).toBeLessThanOrEqual(0.5)
  }
})

test('titles are drawn at the regular weight, so their figures are no heavier than their letters', async () => {
  // Marcellus has one weight, but a title's figures may come from a face with
  // real bold ones: a title left at the browser's bold, or at the mockup's 700,
  // would draw "6" heavier than the words beside it.
  const titles = () =>
    page.locator('h1, h2, .q-title, .plaque-name, .win-title').evaluateAll(els =>
      els
        .filter(el => getComputedStyle(el).fontFamily.includes('Marcellus'))
        .map(el => `${(el.textContent ?? '').trim().slice(0, 40)} ${getComputedStyle(el).fontWeight}`),
    )
  const heavy = async () => (await titles()).filter(line => !line.endsWith(' 400'))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1440, 800))
  await page.waitForFunction(() => window.innerWidth === 1440)

  await page.evaluate(() => { window.location.hash = '#/home' })
  await expect(page.locator('.q-title').first()).toBeVisible()
  expect((await titles()).length).toBeGreaterThan(0)
  expect(await heavy()).toEqual([])

  await page.evaluate(() => { window.location.hash = '#/plan/board' })
  await expect(page.locator('.pl-col-head h2').first()).toBeVisible()
  expect(await heavy()).toEqual([])

  await page.evaluate(() => { window.location.hash = '#/plan' })
  await page.getByRole('button', { name: 'Plan Fix the documentation that explains how a realm reads its quests' }).click()
  await expect(page.locator('.pl-pane-head h2')).toBeVisible()
  expect(await heavy()).toEqual([])
  await page.keyboard.press('Escape')
})
