import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import type { ProjectRecord } from '../../types'
import { makeTask } from '../main/features/tasks/api/fixtures'

// The realm's workspace in the real window, with a real folder, a real
// repository and a real shell. No Claude Code or Codex is started: the quest in
// hand has no session, and what answers in the chat is a stand-in for Ollama.
const APP = join(__dirname, '..')
const KEY = 'demo-abc123'
const SHOTS = process.env.QUEUE_TEA_SHOTS

let home: string
let folder: string
let tree: string
let ollama: Server
let app: ElectronApplication
let page: Page

const shot = async (name: string) => {
  if (SHOTS !== undefined) await page.screenshot({ path: join(SHOTS, `living-${name}.png`) })
}
const resize = async (width: number, height: number) => {
  await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size.width, size.height), { width, height })
  await page.waitForFunction(w => window.innerWidth === w, width)
}
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd, encoding: 'utf8' })
const mode = (name: string) => page.getByRole('group', { name: 'What the realm shows' }).getByRole('button', { name }).click()
const saying = async (text: string) => {
  await page.getByRole('textbox', { name: 'Message to the realm’s helpers' }).fill(text)
  await page.keyboard.press('Enter')
}
// The folder stays as it was left, and a press on an open one closes it.
const openSrc = async () => {
  const row = page.getByRole('treeitem', { name: 'src' })
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click()
}
const lastLine = () => page.locator('.chat-lines > li').last()

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-living-')))
  folder = join(home, 'demo')
  tree = join(home, 'demo-parser')
  await mkdir(join(folder, 'src'), { recursive: true })
  await mkdir(join(folder, 'docs'))
  await writeFile(join(folder, 'src/parser.ts'), "import { word } from './word'\n\nexport const parse = (text: string): string[] => text.split(' ').map(word)\n")
  await writeFile(join(folder, 'src/word.ts'), 'export const word = (text: string): string => text.trim()\n')
  await writeFile(join(folder, 'docs/guide.md'), '# Guide\n\n- [x] Read the **parser**\n- See [the code](../src/parser.ts)\n')
  await writeFile(join(folder, 'people.csv'), 'name,town\r\nAda,"London, UK"\r\n')
  await writeFile(join(folder, 'run.log'), '09:00 INFO start\n09:01 ERROR no parser\n  at parse\n')
  await writeFile(join(folder, 'notes.ipynb'), JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells: [{ cell_type: 'markdown', id: 'a', metadata: {}, source: ['# A look\n'] }, { cell_type: 'code', id: 'b', metadata: {}, execution_count: 1, outputs: [{ output_type: 'stream', name: 'stdout', text: ['4\n'] }], source: ['print(2 + 2)'] }] }, null, 1))
  await writeFile(join(folder, 'data.bin'), Buffer.from([0, 1, 2, 72, 105, 255]))
  git(folder, 'init', '-b', 'main')
  git(folder, 'config', 'core.autocrlf', 'false')
  git(folder, 'add', '-A')
  git(folder, 'commit', '-m', 'first')
  git(folder, 'worktree', 'add', '-b', 'task/parser', tree)
  await writeFile(join(tree, 'src/parser.ts'), "import { word } from './word'\n\n// Two spaces are one.\nexport const parse = (text: string): string[] => text.split(/ +/).map(word)\n")

  ollama = createServer((request, response) => {
    const answer = (value: unknown) => response.setHeader('Content-Type', 'application/json').end(JSON.stringify(value))
    if (request.url === '/api/tags') return answer({ models: [{ name: 'gpt-oss:20b', digest: 'd1' }] })
    if (request.url === '/api/show') return answer({ capabilities: ['completion', 'tools', 'thinking'] })
    response.setHeader('Content-Type', 'application/x-ndjson')
    let asked = ''
    request.on('data', piece => { asked += String(piece) })
    request.on('end', () => {
      const words = asked.includes('What to change:') ? ['```ts\n', "export const parse = (words: string) => words.split(' ')", '\n```'] : ['The parser ', 'splits on **spaces**.\n\n', '- See `src/parser.ts`']
      words.forEach((content, i) => setTimeout(() => response.write(`${JSON.stringify({ message: { role: 'assistant', content }, done: false })}\n`), 150 * i))
      setTimeout(() => response.end(`${JSON.stringify({ message: { role: 'assistant', content: '' }, done: true, done_reason: 'stop' })}\n`), 150 * words.length)
    })
  })
  await new Promise<void>(done => ollama.listen(0, '127.0.0.1', done))

  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  const seed: ProjectRecord = {
    version: 1,
    project: { name: 'Demo realm', path: folder },
    docsLogPath: null,
    playNext: null,
    feature: null,
    tasks: [
      makeTask({ id: 'parser', title: 'Split on any space', state: 'current', branch: 'task/parser', baseBranch: 'main', worktreePath: tree, started: '2026-12-30T09:00:00+00:00' }),
      makeTask({ id: 'gate', title: 'Mend the gate', priority: 'high' }),
      makeTask({ id: 'lamp', title: 'Light the lamp' }),
      makeTask({ id: 'door', title: 'Paint the door', blockedBy: ['gate'] }),
    ],
    unassignedMinutesByDay: {},
    requests: [],
  }
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify(seed, null, 2))
  app = await electron.launch({
    // QUEUE_TEA_EXE tries a packed app instead of the development one.
    ...(process.env.QUEUE_TEA_EXE === undefined ? { args: [join(APP, 'out/main/main.js')] } : { executablePath: process.env.QUEUE_TEA_EXE, args: [] }),
    cwd: APP,
    env: { ...process.env, HOME: home, USERPROFILE: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage', QUEUE_TEA_OLLAMA_PORT: String((ollama.address() as AddressInfo).port) },
  })
  page = await app.firstWindow()
  page.on('console', message => {
    if (message.type() === 'error') console.log(`window: ${message.text()}`)
  })
  page.on('pageerror', err => console.log(`window: ${err.stack ?? err.message}`))
  await resize(1440, 900)
})

test.afterAll(async () => {
  await app?.close().catch(() => {})
  ollama?.close()
  await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

test('Home opens as the realm’s workspace: helpers, the chat and its quests', async () => {
  await expect(page.getByRole('heading', { name: 'Hi, I’m BrewQuest. What shall we make of Demo realm today?' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Talk to/ })).toHaveCount(8)
  await expect(page.getByRole('complementary', { name: 'Quests' }).getByRole('button', { name: /Split on any space/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start Mend the gate' })).toBeVisible()
  await shot('companion')
})

test('a realm pressed in the sidebar opens its Home, from any page', async () => {
  const realm = page.getByRole('navigation', { name: 'Realms' }).getByRole('button', { name: /Demo realm/ })
  for (const name of ['Library', 'Hoard', 'Settings']) {
    await page.getByRole('link', { name: new RegExp(`^${name}`) }).click()
    await expect(page.getByRole('complementary', { name: 'Quests' }), name).toHaveCount(0)
    await realm.click()
    await expect(page.getByRole('textbox', { name: 'Message to the realm’s helpers' }), name).toBeVisible()
  }
})

test('the Calendar is a page of its own: its old link lands on it in place, and New event works there', async () => {
  const before = await page.evaluate(() => window.history.length)
  await page.evaluate(() => void (window.location.hash = '#/plan/calendar'))
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/calendar')
  expect(await page.evaluate(() => window.history.length)).toBe(before + 1)
  const header = page.locator('header.page-h')
  await expect(header.locator('h1')).toHaveText('Calendar')
  await expect(page.getByRole('group', { name: 'Plan views' })).toHaveCount(0)
  await header.getByRole('button', { name: 'New event' }).click()
  await page.getByRole('dialog', { name: 'New event' }).getByLabel(/^Title/).fill('Review the parser')
  await page.getByRole('button', { name: 'Add event' }).click()
  await expect(page.getByRole('button', { name: 'Edit Review the parser' })).toBeVisible()
  await shot('calendar')
  await page.goBack()
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#/home')
})

test('a plain command answers without a model, and a change waits for Do it', async () => {
  await saying('what can start?')
  await expect(lastLine()).toContainText('Mend the gate')
  await saying('start all eligible quests')
  const card = page.getByRole('region', { name: /Start/ }).last()
  await expect(card.getByRole('button', { name: 'Start', exact: true })).toBeVisible()
  await shot('chat')
  await card.getByRole('button', { name: 'Not now' }).click()
  await expect(card.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0)
  const { tasks } = JSON.parse(await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8')) as ProjectRecord
  expect(tasks.filter(task => task.state === 'current').map(task => task.id)).toEqual(['parser'])
})

test('other words go to the model on this computer, and its answer comes as it is written', async () => {
  await page.getByRole('button', { name: /^Talk to Mocha Mockup/ }).click()
  await page.keyboard.type('how does the parser split?')
  await page.keyboard.press('Enter')
  await expect(lastLine()).toContainText('splits on spaces')
  await expect(lastLine()).toContainText('gpt-oss 20B')
  await expect(lastLine().locator('strong')).toHaveText('spaces')
  await shot('answer')
})

test('the realm’s notes are beside the chat: jot one, open it, and write in it on its own page', async () => {
  await page.getByRole('tab', { name: 'Notes' }).click()
  await page.getByRole('textbox', { name: 'Jot an idea' }).fill('Ask about tabs too')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /Ask about tabs too/ }).click()
  await expect(page.getByRole('heading', { name: 'Ask about tabs too' })).toBeVisible()
  await shot('notes')
  await page.getByRole('button', { name: 'Write in it' }).click()
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Ask about tabs too')
  await page.getByRole('link', { name: 'Home', exact: true }).click()
  await page.getByRole('tab', { name: 'Chat' }).click()
})

test('the running quest shows what it did and what it changed', async () => {
  await page.getByRole('complementary', { name: 'Quests' }).getByRole('button', { name: /Split on any space/ }).click()
  const run = page.getByRole('region', { name: 'Split on any space' })
  await expect(run.getByText('Started')).toBeVisible()
  await expect(run.getByRole('button', { name: 'Open Claude Code here' })).toBeVisible()
  await shot('run-activity')
  await run.getByRole('tab', { name: 'Changes' }).click()
  await run.getByRole('button', { name: /src\/parser\.ts/ }).click()
  await expect(run.locator('.fl-diff')).toContainText('Two spaces are one.')
  await shot('run-changes')
})

test('a quest that asks whether it is done leaves room for what it did', async () => {
  const file = join(home, '.queue-tea/projects', `${KEY}.json`)
  const before = await readFile(file, 'utf8')
  const record = JSON.parse(before) as ProjectRecord
  const criteria = Array.from({ length: 5 }, (_, i) => `Point ${i + 1} of what it should do, said in enough words to fill a line of the card`)
  await writeFile(file, JSON.stringify({ ...record, tasks: record.tasks.map(task => (task.id === 'parser' ? { ...task, review: { at: '2026-12-30T10:00:00+00:00', checked: 'All of the tests pass. '.repeat(12) }, criteria } : task)) }))
  const run = page.getByRole('region', { name: 'Split on any space', exact: true })
  await expect(run.getByRole('button', { name: /^Yes, finish it/ })).toBeVisible()
  await expect(run.getByRole('button', { name: 'Open Claude Code here' })).toBeInViewport({ ratio: 1 })
  await run.getByRole('tab', { name: 'Activity' }).click()
  await expect.poll(async () => (await run.getByRole('tabpanel').boundingBox())?.height).toBeGreaterThan(200)
  await run.getByText('Started').scrollIntoViewIfNeeded()
  await expect(run.getByText('Started')).toBeInViewport({ ratio: 1 })
  await shot('run-asks')
  await writeFile(file, before)
  await expect(run.getByRole('button', { name: /^Yes, finish it/ })).toHaveCount(0)
})

test('the editor saves by itself, follows the disk, and never writes over a newer file', async () => {
  await mode('Developer')
  // The quest that was in front brought its own folder.
  const place = page.getByRole('combobox', { name: 'Which folder' })
  await expect(place).toHaveValue('parser')
  await place.selectOption('')
  await page.getByRole('treeitem', { name: 'src' }).click()
  await page.getByRole('treeitem', { name: 'parser.ts' }).dblclick()
  await expect(page.locator('.fl-monaco .view-lines')).toContainText('export const parse')
  await shot('editor')
  await page.locator('.fl-monaco .view-lines').click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.type('// mine')
  await page.keyboard.press('Enter')
  await expect.poll(() => readFile(join(folder, 'src/parser.ts'), 'utf8')).toMatch(/^\/\/ mine\r?\n/)
  const kept = await readFile(join(folder, 'src/parser.ts'), 'utf8')
  await writeFile(join(folder, 'src/parser.ts'), `// by someone else\n${kept}`)
  await expect(page.locator('.fl-monaco .view-lines')).toContainText('by someone else', { timeout: 10_000 })
  await page.getByRole('checkbox', { name: 'Save by itself' }).uncheck()
  await page.locator('.fl-monaco .view-lines').click()
  await page.keyboard.type('x')
  await writeFile(join(folder, 'src/parser.ts'), '// newer\n')
  await expect(page.getByText('This file was changed on the disk while you were writing here.')).toBeVisible({ timeout: 10_000 })
  await shot('editor-newer')
  const word = await page.locator('.suggest-widget.visible').boundingBox()
  const typed = await page.locator('.fl-monaco .view-line').last().boundingBox()
  expect(Math.abs(word!.y - typed!.y)).toBeLessThan(60)
  expect(await readFile(join(folder, 'src/parser.ts'), 'utf8')).toBe('// newer\n')
  await page.getByRole('button', { name: 'Take the newer one' }).click()
  await expect(page.locator('.fl-monaco .view-lines')).toHaveText('// newer')
  await writeFile(join(folder, 'src/parser.ts'), kept)
  await page.getByRole('checkbox', { name: 'Save by itself' }).check()
})

test('beside the editor the chat stays whole: its title on one line, and its box as tall as the words in it', async () => {
  await mode('Developer')
  await page.getByRole('tab', { name: 'Chat', exact: true }).click()
  const box = page.getByRole('textbox', { name: 'Message to the realm’s helpers' })
  const room = () => box.evaluate(one => ({ height: one.clientHeight, over: one.scrollHeight - one.clientHeight }))
  const empty = await room()
  expect(empty.over).toBeLessThanOrEqual(1)
  await box.fill('one\ntwo\nthree\nfour\nfive')
  const full = await room()
  expect(full.over).toBeLessThanOrEqual(1)
  expect(full.height).toBeGreaterThan(empty.height + 20)
  await box.fill('')
  await mode('Companion')
  expect((await room()).height).toBeLessThan(40)
  await mode('Developer')
  expect(await page.getByRole('heading', { name: 'Realm chat' }).evaluate(one => Math.round(one.getBoundingClientRect().height / parseFloat(getComputedStyle(one).lineHeight)))).toBe(1)
})

test('go to definition leads into another file', async () => {
  const [parser, word] = [join(folder, 'src/parser.ts'), join(folder, 'src/word.ts')]
  const before = [await readFile(parser, 'utf8'), await readFile(word, 'utf8')] as const
  await writeFile(word, `${before[1]}\nexport const first = (text: string): string => text\n`)
  await writeFile(parser, "import { first } from './word.js'\n\nfirst('a b')\n")
  await expect(page.locator('.fl-monaco .view-lines')).toContainText("first('a b')", { timeout: 10_000 })
  const line = await page.locator('.fl-monaco .view-line').nth(2).boundingBox()
  await page.mouse.click(line!.x + 14, line!.y + 10)
  await expect(async () => {
    await page.keyboard.press('F12')
    await expect(page.getByRole('tab', { name: /word\.ts/ })).toHaveAttribute('aria-selected', 'true', { timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  await expect(page.locator('.fl-monaco .view-lines')).toContainText('export const first')
  await writeFile(parser, before[0])
  await writeFile(word, before[1])
  await page.getByRole('button', { name: /Close word\.ts/ }).click()
})

test('every use of a name is found in files that were never opened, and a new name goes in only where all of them are in view', async () => {
  const [word, other, unlike] = [join(folder, 'src/word.ts'), join(folder, 'src/other.ts'), join(folder, 'src/unlike.ts')]
  const before = await readFile(word, 'utf8')
  await writeFile(other, "import { word } from './word'\n\nexport const loud = (one: string): string => word(one).toUpperCase()\n")
  await writeFile(unlike, "export const word = 'the same letters, another thing'\n")
  await page.keyboard.press('Control+p')
  await page.getByRole('combobox', { name: 'Part of a file’s name' }).fill('word.ts')
  await expect(page.getByRole('option', { name: /word\.ts/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('.fl-monaco .view-lines')).toContainText('export const word')
  // Into the first place in the file that says it, whatever the editor drew it with.
  const at = async (text: string) => {
    const spot = await page.locator('.fl-monaco .view-lines').evaluate((lines, wanted) => {
      const walk = document.createTreeWalker(lines, NodeFilter.SHOW_TEXT)
      for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
        const from = (node.textContent ?? '').search(new RegExp(`\\b${wanted}\\b`))
        if (from === -1) continue
        const range = document.createRange()
        range.setStart(node, from)
        range.setEnd(node, from + wanted.length)
        const { x, y, width, height } = range.getBoundingClientRect()

        return { x: x + width / 2, y: y + height / 2 }
      }

      return null
    }, text)
    await page.mouse.click(spot!.x, spot!.y)
  }
  await at('word')
  const list = page.locator('.reference-zone-widget')
  await expect(async () => {
    await page.keyboard.press('Shift+F12')
    await expect(list).toContainText('other.ts', { timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  await expect(list).toContainText('parser.ts')
  await expect(list).not.toContainText('unlike.ts')
  await shot('uses')
  await page.keyboard.press('Escape')
  await at('word')
  await page.keyboard.press('F2')
  await expect(page.locator('.monaco-editor-overlaymessage')).toContainText('This name is also used in 2 other files')
  // It fades in.
  await expect.poll(() => page.locator('.monaco-editor-overlaymessage').evaluate(box => getComputedStyle(box).opacity)).toBe('1')
  await shot('rename-refused')
  expect(await readFile(word, 'utf8')).toBe(before)
  await at('text')
  await page.keyboard.press('F2')
  await page.locator('.rename-input').fill('said')
  await page.keyboard.press('Enter')
  await expect.poll(() => readFile(word, 'utf8')).toBe(before.replaceAll('text', 'said'))
  await page.keyboard.press('Control+z')
  await expect.poll(() => readFile(word, 'utf8')).toBe(before)
  await rm(other)
  await rm(unlike)
  await page.getByRole('button', { name: /Close word\.ts/ }).click()
})

test('lines change by words: shown first, taken by hand, and undone in one step', async () => {
  const parser = join(folder, 'src/parser.ts')
  const before = await readFile(parser, 'utf8')
  await page.getByRole('tab', { name: /parser\.ts/ }).click()
  await page.locator('.fl-monaco .view-line').filter({ hasText: 'export const parse' }).click()
  await page.keyboard.press('Control+i')
  const wish = page.getByRole('textbox', { name: /^What should change in line \d/ })
  await expect(wish).toBeFocused()
  await wish.fill('call it words')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Written by gpt-oss:20b. Nothing has changed yet.')).toBeVisible()
  await expect(page.locator('.fl-rewrite .fl-diff')).toContainText('(words: string)')
  await shot('rewrite')
  expect(await readFile(parser, 'utf8')).toBe(before)
  await page.getByRole('button', { name: 'Use it' }).click()
  await expect.poll(() => readFile(parser, 'utf8')).toContain('(words: string)')
  await page.keyboard.press('Control+z')
  await expect.poll(() => readFile(parser, 'utf8')).toBe(before)
})

test('a file opens by part of its name, and from a search at its line', async () => {
  await page.keyboard.press('Control+p')
  await page.getByRole('combobox', { name: 'Part of a file’s name' }).fill('guide')
  await expect(page.getByRole('option', { name: 'docs/guide.md' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tab', { name: 'guide.md' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('group', { name: 'How to show this file' }).getByRole('button', { name: 'Preview' }).click()
  await expect(page.locator('.fl-markdown').getByRole('heading', { name: 'Guide' })).toBeVisible()
  await shot('markdown')
  await page.getByRole('group', { name: 'Files, search or changes' }).getByRole('button', { name: 'Search' }).click()
  await page.getByRole('searchbox', { name: 'Find in files' }).fill('text.trim')
  await page.getByRole('button', { name: /text\.trim/ }).click()
  await expect(page.getByRole('tab', { name: 'word.ts' })).toHaveAttribute('aria-selected', 'true')
  await shot('search')
  await page.getByRole('group', { name: 'Files, search or changes' }).getByRole('button', { name: 'Files' }).click()
})

test('tables, notebooks, logs and bytes each have a look of their own', async () => {
  await page.getByRole('treeitem', { name: 'people.csv' }).click()
  const town = page.getByRole('textbox', { name: 'Row 2, column 2' })
  await expect(town).toHaveValue('London, UK')
  await town.fill('Paris')
  await page.keyboard.press('Enter')
  await expect.poll(() => readFile(join(folder, 'people.csv'), 'utf8')).toBe('name,town\r\nAda,Paris\r\n')
  await shot('table')
  await page.getByRole('treeitem', { name: 'notes.ipynb' }).click()
  await expect(page.locator('.fl-notebook').getByRole('heading', { name: 'A look' })).toBeVisible()
  await shot('notebook')
  await page.getByRole('treeitem', { name: 'run.log' }).click()
  await page.getByRole('button', { name: 'Errors 2' }).click()
  await expect(page.locator('.fl-lines li')).toHaveCount(2)
  await page.getByRole('treeitem', { name: 'data.bin' }).click()
  await expect(page.locator('.fl-bytes pre')).toContainText('00 01 02 48 69 ff')
})

test('a notebook’s cells run in a real Python: printed as they go, stopped, saved, and ended with the tab', async () => {
  // Only where this computer has Python with a kernel.
  const hasKernel = ['python3', 'python'].some(name => spawnSync(name, ['-c', 'import ipykernel, jupyter_client']).status === 0)
  test.skip(!hasKernel, 'no Python with ipykernel here')
  test.setTimeout(120_000)
  await page.getByRole('treeitem', { name: 'notes.ipynb' }).dblclick()
  const cells = page.locator('.fl-cell')
  const code = cells.nth(1).getByRole('textbox')
  await code.fill('import os, time\nname = os.path.basename(os.getcwd())\nfor i in range(3):\n    print(i, flush=True)\n    time.sleep(0.4)\nname')
  await code.press('Control+Enter')
  await expect(cells.nth(1)).toContainText('[*]')
  await expect(page.locator('.fl-kernel')).toContainText('Starting Python…')
  await expect(cells.nth(1).locator('.fl-out').first()).toContainText('0', { timeout: 60_000 })
  await shot('notebook-runs')
  await expect(cells.nth(1)).toContainText('[1]')
  await expect(cells.nth(1).locator('.fl-out').last()).toHaveText("'demo'")
  // The next cell knows what the first one made; one that never ends is stopped.
  await cells.nth(1).getByRole('button', { name: 'Add code below' }).click()
  const second = cells.nth(2).getByRole('textbox')
  await second.fill('print(name)\nwhile True: pass')
  await second.press('Control+Enter')
  await expect(cells.nth(2).locator('.fl-out').first()).toHaveText('demo\n')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(cells.nth(2)).toContainText('KeyboardInterrupt')
  await expect(page.locator('.fl-kernel')).toContainText('is ready')
  await shot('notebook-ran')
  await expect.poll(async () => {
    const saved = JSON.parse(await readFile(join(folder, 'notes.ipynb'), 'utf8')) as { cells: { execution_count?: number }[] }

    return saved.cells.map(cell => cell.execution_count)
  }).toEqual([undefined, 1, 2])
  await page.getByRole('button', { name: /^Close notes.ipynb/ }).click()
  await page.getByRole('treeitem', { name: 'notes.ipynb' }).dblclick()
  await expect(page.locator('.fl-kernel')).toContainText('2 code cells in Python')
  await expect(page.getByRole('button', { name: 'End Python' })).toHaveCount(0)
})

test('the terminal is a real shell in the realm’s folder, and outlives the page and a reload', async () => {
  await page.getByRole('button', { name: /Terminal/, expanded: false }).click()
  await expect(page.locator('.dock .xterm-rows')).toContainText('demo', { timeout: 20_000 })
  await page.locator('.dock .xterm').click()
  await page.keyboard.type('echo "living $(6*7)"')
  await page.keyboard.press('Enter')
  await expect(page.locator('.dock .xterm-rows')).toContainText('living 42', { timeout: 20_000 })
  await shot('terminal')
  // Its upper edge follows the mouse, and stays where it is let go.
  const edge = page.getByRole('separator', { name: 'Terminal height' })
  const before = Number(await edge.getAttribute('aria-valuenow'))
  const at = (await edge.boundingBox())!
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
  await page.mouse.down()
  await page.mouse.move(at.x + at.width / 2, at.y - 60, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => Number(await edge.getAttribute('aria-valuenow'))).toBeGreaterThan(before + 40)
  await page.mouse.move(at.x, at.y + 200)
  await expect.poll(async () => Number(await edge.getAttribute('aria-valuenow'))).toBeGreaterThan(before + 40)
  await page.getByRole('link', { name: 'Quests', exact: true }).click()
  await page.getByRole('link', { name: 'Home', exact: true }).click()
  await expect(page.locator('.dock .xterm-rows')).toContainText('living 42')
  await page.reload()
  await expect(page.locator('.dock .xterm-rows')).toContainText('living 42', { timeout: 20_000 })
})

test('two terminals side by side: each its own shell, the keyboard where you press, and back to one', async () => {
  const panes = page.getByRole('tabpanel')
  const isSplit = await page.getByRole('button', { name: 'Split', exact: true }).isVisible()
  if (!isSplit) await page.getByRole('button', { name: 'Terminal', exact: true }).click()
  await page.getByRole('button', { name: 'Split', exact: true }).click()
  await expect(panes).toHaveCount(2)
  await expect(panes.nth(1)).toHaveClass(/on/)
  // The shell is there once it has written its first line.
  await expect(panes.nth(1).locator('.xterm-rows')).toContainText(/\S/, { timeout: 20_000 })
  await page.keyboard.type('echo right-$(6*7)\r')
  await expect(panes.nth(1).locator('.xterm-rows')).toContainText('right-42', { timeout: 20_000 })
  await panes.nth(0).locator('.term-box').click()
  await expect(panes.nth(0)).toHaveClass(/on/)
  await page.keyboard.type('echo left-$(5*5)\r')
  await expect(panes.nth(0).locator('.xterm-rows')).toContainText('left-25', { timeout: 20_000 })
  await expect(panes.nth(1).locator('.xterm-rows')).not.toContainText('left-25')
  await shot('split-terminals')
  await page.getByRole('button', { name: 'Show one' }).click()
  await expect(panes).toHaveCount(1)
  await expect(panes.locator('.xterm-rows')).toContainText('left-25')
  await expect(page.locator('.dock-tab')).toHaveCount(2)
})

// A panel's blur would hold a window opened from inside it in the panel.
test('every window opened from inside a panel covers the whole app', async () => {
  const covers = async (name: string | RegExp) => {
    const dialog = page.getByRole('dialog', { name })
    await expect(dialog).toBeVisible()
    const [scrim, box, room] = [await page.locator('.scrim').boundingBox(), await dialog.boundingBox(), await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))]
    expect({ name: String(name), x: scrim!.x, y: scrim!.y, width: scrim!.width, height: scrim!.height }).toEqual({ name: String(name), x: 0, y: 0, ...room })
    expect(Math.abs(box!.x + box!.width / 2 - room.width / 2)).toBeLessThan(2)
    await shot(`window-${String(name).replace(/\W+/g, '-')}`)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  }
  await mode('Companion')
  for (const [choice, title] of [['About Tea-DD', 'About Tea-DD'], ['Give it an order', /Tea-DD/], ['What it remembers', /Tea-DD/]] as const) {
    await page.getByRole('button', { name: 'More for Tea-DD' }).click()
    await page.getByRole('menuitem', { name: choice }).click()
    await covers(title)
  }
  await mode('Developer')
  await page.getByRole('treeitem', { name: 'src' }).click()
  await page.keyboard.press('F2')
  await covers(/src/)
  // Only a terminal in which something still runs asks before it closes.
  await page.locator('.dock .xterm').click()
  await page.keyboard.type(process.platform === 'win32' ? 'ping -n 60 127.0.0.1' : 'sleep 60')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1500)
  await page.locator('.dock-close').first().click()
  await covers('Close this terminal?')
})

test('a long answer opens at its first line, and folds its list', async () => {
  const file = join(home, '.queue-tea/projects', `${KEY}.json`)
  const before = await readFile(file, 'utf8')
  const record = JSON.parse(before) as ProjectRecord
  const queued = record.tasks.find(task => task.state === 'queued')!
  await mode('Companion')
  await writeFile(file, JSON.stringify({ ...record, tasks: [...record.tasks, ...Array.from({ length: 30 }, (_, i) => ({ ...queued, id: `long-${i}`, title: `Long quest ${i}` }))] }))
  await saying('what can start?')
  const first = lastLine().getByText(/quests can start now/)
  await expect(first).toBeInViewport({ ratio: 1 })
  await lastLine().getByRole('button', { name: /^Show \d+ more/ }).click()
  await expect(lastLine().getByRole('listitem').filter({ hasText: 'Long quest' })).toHaveCount(30)
  await expect(lastLine().getByRole('listitem').nth(8)).toBeInViewport({ ratio: 1 })
  await saying('start all')
  await expect(lastLine().getByRole('button', { name: 'Start', exact: true })).toBeInViewport({ ratio: 1 })
  await shot('chat-many')
  const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getSize())
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1100, 700))
  await expect(lastLine().getByRole('button', { name: 'Start', exact: true })).toBeInViewport({ ratio: 1 })
  await app.evaluate(({ BrowserWindow }, [width, height]) => BrowserWindow.getAllWindows()[0]!.setSize(width!, height!), size)
  await lastLine().getByRole('button', { name: 'Not now' }).click()
  await saying('status')
  await expect(lastLine()).toContainText('in hand')
  await expect(lastLine()).toBeInViewport()
  await writeFile(file, before)
})

test('Mission Control is Home as it was', async () => {
  await mode('Mission Control')
  await expect(page.getByRole('heading', { name: 'Split on any space', level: 1 })).toBeVisible()
  await shot('mission')
})

test('at 900 one column shows at a time, and nothing is cut', async () => {
  await resize(899, 800)
  await mode('Companion')
  await shot('narrow-chat')
  await page.getByRole('group', { name: 'What to show' }).getByRole('button', { name: 'Helpers' }).click()
  await expect(page.getByRole('button', { name: /^Talk to/ })).toHaveCount(8)
  await shot('narrow-helpers')
  await mode('Developer')
  await shot('narrow-files')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await resize(900, 800)
  await mode('Companion')
  await shot('w900')
  expect(existsSync(join(home, '.queue-tea/chat', `${KEY}.json`))).toBe(true)
})

test('a window that closes asks about words that aren’t saved, and can stay or save them', async () => {
  await resize(1440, 900)
  await mode('Developer')
  const word = join(folder, 'src/word.ts')
  const before = await readFile(word, 'utf8')
  // The page was loaded again since, so the folder is closed.
  await page.getByRole('tab', { name: 'Files' }).or(page.getByRole('button', { name: 'Files', exact: true })).first().click()
  await openSrc()
  await page.getByRole('treeitem', { name: 'word.ts' }).dblclick()
  const auto = page.getByRole('checkbox', { name: 'Save by itself' })
  await auto.uncheck()
  await page.locator('.fl-monaco .view-lines').click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.type('// kept')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('tab', { name: /word\.ts/ })).toBeVisible()
  // The system's own question can't be clicked from here, so its answer is given in its place.
  const closeWith = (answer: number) => app.evaluate(({ BrowserWindow, dialog }, picked) => {
    const asked = globalThis as unknown as { asked: string[] }
    asked.asked = []
    dialog.showMessageBox = (async (...args: unknown[]) => {
      asked.asked.push((args.at(-1) as { detail: string }).detail)

      return { response: picked, checkboxChecked: false }
    }) as never
    BrowserWindow.getAllWindows()[0]?.close()
  }, answer)
  const asked = () => app.evaluate(() => (globalThis as unknown as { asked: string[] }).asked)
  await closeWith(2)
  await expect.poll(asked).toEqual([expect.stringContaining('src/word.ts')])
  await expect(page.getByRole('button', { name: 'Open a file by name' }).or(page.locator('.fl-monaco')).first()).toBeVisible()
  expect(await readFile(word, 'utf8')).toBe(before)
  const closed = page.waitForEvent('close')
  await closeWith(0)
  await closed
  expect((await readFile(word, 'utf8')).replace(/\r/g, '')).toBe(`// kept\n${before.replace(/\r/g, '')}`)
})
