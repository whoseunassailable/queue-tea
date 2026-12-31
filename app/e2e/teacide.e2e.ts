import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { openInMissionControl } from './mission'

const APP = join(__dirname, '..')
const SHOTS = process.env.QUEUE_TEA_SHOTS
const BLOCK = 'tea-cide-audit'

let home: string
let app: ElectronApplication
let page: Page

const event = (value: object) => `printf '%s\\n' '${JSON.stringify(value).replace(/'/g, "'\\''")}'`
const FINDINGS = {
  summary: 'One thing would slow a newcomer down.',
  findings: [
    { title: 'Run audit hides below the fold', place: 'Tea-cide, setup panel', category: 'usability', kind: 'usability', severity: 'medium', priority: 'high', confidence: 'medium', verification: 'seen', wrong: 'The Run button sits under seven ticks.', expected: 'The main action in view.', matters: 'A first-time user scrolls to find it.', change: 'Fold the perspectives behind a disclosure.', because: 'Most audits keep the default.', alternatives: [{ text: 'Sticky footer', tradeoff: 'Covers the last tick' }], evidence: ['E1'], criteria: ['Run audit is visible at 800 px high.'], difficulty: 'easy', points: 2, perspectives: ['first-time'] },
  ],
}

// A stand-in for claude, found before the real one, so no test spends tokens.
// It reads the screenshot, then waits until the test lets it answer.
const plantClaude = async () => {
  const bin = join(home, 'bin')
  await mkdir(bin, { recursive: true })
  await writeFile(
    join(bin, 'claude'),
    `#!/bin/sh
printf '%s\\n' "$*" >> '${home}/claude-calls'
${event({ type: 'system', subtype: 'init', agents: ['claude', 'queue-tea:tea-cide'] })}
${event({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: '/x/attachments/shot.png' } }] } })}
while [ ! -f '${home}/claude-go' ]; do sleep 0.05; done
rm '${home}/claude-go'
${event({ type: 'result', subtype: 'success', is_error: false, result: `Looked at it.\n\`\`\`${BLOCK}\n${JSON.stringify(FINDINGS)}\n\`\`\`` })}
`,
  )
  await chmod(join(bin, 'claude'), 0o755)

  return bin
}

const shot = async (name: string, full = false) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full })
}

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-teacide-'))
  const folder = join(home, '.queue-tea/projects')
  const realm = join(home, 'alpha')
  await mkdir(folder, { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await mkdir(realm)
  await writeFile(join(realm, 'CLAUDE.md'), '# Alpha')
  await writeFile(
    join(folder, 'alpha-abc123.json'),
    JSON.stringify({ version: 1, project: { name: 'alpha', path: realm }, docsLogPath: null, playNext: null, feature: null, tasks: [], unassignedMinutesByDay: {}, requests: [] }),
  )
  const bin = await plantClaude()

  await openInMissionControl(home)
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: /^alpha/ }).click()
  await page.getByRole('link', { name: 'Guild Hall' }).click()
})

// A test that narrows the window puts it back itself, but if it fails or times
// out before then, the window would stay narrow and every later test here
// would fail for that. This puts it back whatever happened, the way a
// finally would, and also after a timeout, which a finally in the test can miss.
test.afterEach(async () => {
  await page?.setViewportSize({ width: 1440, height: 900 })
})

test.afterAll(async () => {
  await app?.close()
  await rm(home, { recursive: true, force: true })
})

test('Tea-cide’s card in the Guild Hall opens its workspace', async () => {
  const card = page.locator('.member', { has: page.getByRole('heading', { name: 'Tea-cide' }) })
  await card.scrollIntoViewIfNeeded()
  await expect(card.getByText('Show me a screen, and I’ll say what a person would trip on.')).toBeVisible()
  await shot('teacide-1-guild-card')
  await card.getByRole('link', { name: 'Audits without a quest ›' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Tea-cide' })).toBeVisible()
  await expect(page.getByText('Drop pictures here, paste one with ⌘V, or capture any page with ⌥⌘T.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ready for a Quick Audit' })).toBeVisible()
  await shot('teacide-2-empty')
})

test('Tea-cide fits the window: Start in reach, its labels whole, and Guild Hall still lit', async () => {
  for (const [width, height] of [[1440, 900], [1280, 800]] as const) {
    await page.setViewportSize({ width, height })

    // Start sits inside the window, without scrolling the page.
    const start = await page.getByRole('button', { name: 'Start Quick Audit' }).boundingBox()
    expect(start!.y + start!.height, `at ${width}×${height}`).toBeLessThanOrEqual(height)
    // The Evidence row's button keeps its label on one line.
    const add = page.getByRole('button', { name: /^Add images/ })
    const box = await add.boundingBox()
    const line = await add.evaluate(el => parseFloat(getComputedStyle(el).lineHeight))
    expect(box!.height, `at ${width}×${height}`).toBeLessThan(line * 2)
  }
  await page.setViewportSize({ width: 1440, height: 900 })

  await expect(page.locator('a.side-link', { hasText: 'Guild Hall' })).toHaveClass(/\bon\b/)
  await expect(page.locator('a.side-link', { hasText: 'Guild Hall' })).toHaveAttribute('aria-current', 'true')
})

test('a run with no screenshot is caught before anything runs', async () => {
  await page.getByRole('button', { name: 'Start Quick Audit' }).click()

  await expect(page.getByText('Add at least one screenshot for Tea-cide to look at. It only judges what it can see.')).toBeVisible()
})

test('the window captures itself into the tray from the View menu', async () => {
  // The menu item's own click, as ⌥⌘T would press it.
  await app.evaluate(({ Menu }) => {
    const view = Menu.getApplicationMenu()!.items.find(item => item.label === 'View')!
    view.submenu!.items.find(item => item.label === 'Capture screen for Tea-cide')!.click()
  })

  await expect(page.locator('.tc-shot')).toHaveCount(1)
  await expect(page.locator('.tc-shot').getByText('Guild Hall page')).toBeVisible()
  await expect(page.getByText(/Captured Guild Hall page for Tea-cide/)).toHaveCount(0)
  await expect(page.locator('.tc-shot img')).toHaveJSProperty('complete', true)
  await shot('teacide-3-tray')
})

test('an audit runs with read-only tools, shows its progress, and lists what it found', async () => {
  await page.getByRole('button', { name: 'Design Critique' }).click()
  await page.getByLabel('What to look at').fill('The setup panel')
  await page.getByRole('button', { name: 'First-time user' }).click()
  await expect(page.getByText('Seen as a First-time user')).toBeVisible()
  await shot('teacide-3b-ready')
  await page.getByRole('button', { name: 'Start Design Critique' }).click()

  await expect(page.getByText('Reading shot.png…')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tea-cide is auditing 1 screenshot' })).toBeVisible()
  await shot('teacide-4-running')
  const calls = await readFile(join(home, 'claude-calls'), 'utf8')
  expect(calls).toContain('--agent queue-tea:tea-cide --disallowedTools Bash,Edit,MultiEdit,Write,NotebookEdit,WebFetch,WebSearch,Agent,Task,mcp__queue-tea__task_looks_done --add-dir')
  expect(calls).toContain('<area>')
  await writeFile(join(home, 'claude-go'), '')

  const card = page.getByRole('region', { name: 'Run audit hides below the fold' })
  await expect(card).toBeVisible()
  await expect(page.getByRole('list', { name: 'Findings, most severe first' }).getByRole('button')).toHaveCount(1)
  await expect(card.getByText('The Run button sits under seven ticks.')).toBeVisible()
  await expect(page.locator('.tc-shot')).toHaveCount(0)
  await shot('teacide-5-findings')
  await card.getByRole('button', { name: /More detail/ }).click()
  await expect(card.getByText('Run audit is visible at 800 px high.')).toBeVisible()
  await shot('teacide-6-detail')
  await card.getByRole('button', { name: /Dismiss/ }).hover()
  await expect(card.getByText('Dismiss: it’s right, but not worth doing. Later audits leave it out.')).toBeVisible()
  await shot('teacide-6b-choices')
  await page.mouse.move(0, 0)
})

test('an approved finding goes to BrewQuest as a note', async () => {
  const card = page.getByRole('region', { name: 'Run audit hides below the fold' })
  await card.getByRole('button', { name: 'Approve' }).click()
  await expect(card.getByText('Approved. It goes when you send.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send 1 approved to BrewQuest' })).toBeVisible()
  await shot('teacide-7-approved')
  await page.setViewportSize({ width: 900, height: 900 })
  await page.getByRole('button', { name: 'Run audit hides below the fold' }).click()
  await expect(card.getByRole('button', { name: '‹ All findings' })).toBeVisible()
  await shot('teacide-7b-narrow')
  await card.getByRole('button', { name: '‹ All findings' }).click()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Send 1 approved to BrewQuest' }).click()

  await expect(page.getByText('Sent 1 finding to BrewQuest.')).toBeVisible()
  await expect(page).toHaveURL(/#\/notes$/)
  await expect(page.getByRole('heading', { name: /Tea-cide findings for alpha/ }).first()).toBeVisible()
  await shot('teacide-8-brewquest')
  const kept = JSON.parse(await readFile(join(home, '.queue-tea/teacide/alpha-abc123.json'), 'utf8')) as { audits: { findings: { status: string }[] }[] }
  expect(kept.audits[0]!.findings[0]!.status).toBe('sent')
})
