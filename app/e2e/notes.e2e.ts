import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

import { brewQuestDrafts, plantBrewQuest } from './fake_brewquest'
import { drawnFaces } from './rendered_fonts'
import { openInMissionControl } from './mission'

// The Notes tab end to end: notes are real Markdown files in the home folder,
// and BrewQuest files quests into the realm's real record.

const APP = join(__dirname, '..')
const KEY = 'gait-abc123'

let home: string
let app: ElectronApplication
let page: Page
const errors: string[] = []

const notesDir = () => join(home, '.queue-tea/notes', KEY)
const noteFiles = async () => (await readdir(notesDir())).filter(name => name.endsWith('.md'))
const record = async () => JSON.parse(await readFile(join(home, '.queue-tea/projects', `${KEY}.json`), 'utf8'))

test.beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-notes-'))
  await mkdir(join(home, 'gait'))
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(home, '.queue-tea/sessions'), { recursive: true })
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ version: 2, project: { name: 'Gait-feedback', path: join(home, 'gait') }, docsLogPath: null, playNext: null, feature: null, tasks: [], unassignedMinutesByDay: {}, requests: [] }))
  // A note Obsidian made, to link to.
  await mkdir(notesDir(), { recursive: true })
  await writeFile(join(notesDir(), 'Threat model.md'), '---\ntitle: Threat model\ntags:\n  - security\n---\nWhat could go wrong.')

  const bin = await plantBrewQuest(home)

  await openInMissionControl(home)
  app = await electron.launch({
    args: [join(APP, 'out/main/main.js')],
    cwd: APP,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, HOME: home, QUEUE_TEA_USER_DATA: join(home, 'user-data'), QUEUE_TEA_FLAVOR: 'stage' },
  })
  page = await app.firstWindow()
  page.on('pageerror', err => errors.push(String(err)))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: /^Gait-feedback/ }).click()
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

test('⌘6 opens Notes on the newest note, read from its Markdown file', async () => {
  await page.keyboard.press('Meta+6')

  expect(page.url()).toContain('#/notes')
  await expect(page.getByLabel('Title *')).toHaveValue('Threat model')
  await expect(page.getByLabel('Tags')).toHaveValue('security')
})

test('a jotted idea becomes a note file, and typing saves into it', async () => {
  const capture = page.getByLabel('Jot an idea')
  await capture.fill('Bug Bounty Helper')
  await capture.press('Meta+Enter')
  await expect(page.getByLabel('Title *')).toHaveValue('Bug Bounty Helper')

  const body = page.getByRole('combobox', { name: 'Note' })
  await body.click()
  await body.pressSequentially('A security helper. See [[thr')
  await expect(page.getByRole('option', { name: /Threat model/ })).toBeVisible()
  await body.press('Enter')
  await body.pressSequentially('\n\n- [ ] Scan dependencies\n- [ ] Write the report')
  await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible()

  const files = await noteFiles()
  expect(files).toHaveLength(2)
  const made = files.find(name => name.startsWith('n-'))!
  const text = await readFile(join(notesDir(), made), 'utf8')
  expect(text).toContain('title: "Bug Bounty Helper"')
  expect(text).toContain('aliases: ["Bug Bounty Helper"]')
  expect(text).toContain('A security helper. See [[Threat model]]\n\n- [ ] Scan dependencies\n- [ ] Write the report')
})

test('the linked note shows the backlink', async () => {
  await page.getByRole('navigation', { name: 'Notes' }).getByRole('button', { name: /^Threat model/ }).click()

  await expect(page.getByRole('complementary', { name: 'About this note' }).getByRole('button', { name: 'Bug Bounty Helper' })).toBeVisible()
  await page.getByRole('complementary', { name: 'About this note' }).getByRole('button', { name: 'Bug Bounty Helper' }).click()
  await expect(page.getByLabel('Title *')).toHaveValue('Bug Bounty Helper')
})

test('dragging BrewQuest highlights notes and opens their review without filing; the button still works with Enter', async () => {
  const teapot = () => page.getByLabel('Drag BrewQuest onto a note')
  const list = page.getByRole('navigation', { name: 'Notes' })
  const other = list.getByRole('button', { name: /^Threat model/ })
  const inspector = page.getByRole('complementary', { name: 'About this note' })
  const before = await record()
  const files = await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))
  await teapot().dragTo(inspector)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await record()).toEqual(before)
  expect(await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))).toEqual(files)

  const source = (await teapot().boundingBox())!
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
  await page.mouse.down()
  try {
    await page.mouse.move(source.x + source.width / 2 - 15, source.y + source.height / 2 - 15, { steps: 5 })
    await expect(other).toHaveAttribute('data-brew-target', 'true')
    const target = (await other.boundingBox())!
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 })
    // The first move enters the row; a second move delivers its dragover.
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2)
    await expect(other).toHaveAttribute('data-brew-over', 'true')
    await page.screenshot({ path: '/private/tmp/queue-tea-brewquest-targets.png' })
  } finally {
    await page.mouse.up()
  }
  const otherSheet = page.getByRole('dialog', { name: 'Turn Threat model into quests' })
  await expect(otherSheet).toBeVisible()
  await otherSheet.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Turn into quests…' })).toBeFocused()
  expect(await record()).toEqual(before)

  await teapot().dragTo(list.getByRole('button', { name: /^Bug Bounty Helper/ }))
  const sheet = page.getByRole('dialog', { name: 'Turn Bug Bounty Helper into quests' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.setViewportSize({ width: 760, height: 900 })
  await teapot().dragTo(page.getByRole('combobox', { name: 'Note' }))
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await page.locator('.nt-editor').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  const button = page.getByRole('button', { name: 'Turn into quests…' })
  await button.focus()
  await button.press('Enter')
  await expect(sheet).toBeVisible()
  // Opened by keyboard, focus is in the sheet, never left on the page behind it.
  await expect.poll(() => sheet.evaluate(box => box.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(errors).toEqual([])
})

test('BrewQuest files the checklist as a saga in the realm’s queue, linked back to the note', async () => {
  await page.getByRole('button', { name: 'Turn into quests…' }).click()
  const sheet = page.getByRole('dialog', { name: 'Turn Bug Bounty Helper into quests' })
  // Claude Code here has no BrewQuest helper, so the sheet says so and drafts the checklist.
  await expect(sheet.getByText("Claude Code doesn't have BrewQuest yet.", { exact: false })).toBeVisible()
  await expect(sheet.getByLabel('Parent quest *')).toHaveValue('Bug Bounty Helper')
  await sheet.getByRole('button', { name: 'File 3 quests' }).click()
  await expect(sheet).toBeHidden()

  const tasks = (await record()).tasks as { id: string; title: string; parentIds: string[]; description: string }[]
  expect(tasks.map(task => task.title)).toEqual(['Bug Bounty Helper', 'Scan dependencies', 'Write the report'])
  expect(tasks[1]!.parentIds).toEqual([tasks[0]!.id])
  expect(tasks[1]!.description).toBe('From the note "Bug Bounty Helper" in Notes.')
  const about = page.getByRole('complementary', { name: 'About this note' })
  await expect(about.getByRole('button', { name: 'Open Scan dependencies in Quests' })).toBeVisible()

  // Opened again by keyboard, the filed parent's box can't be unticked, so
  // focus goes to the first control that takes it, never to the page behind.
  const turn = page.getByRole('button', { name: 'Turn into quests…' })
  await turn.focus()
  await turn.press('Enter')
  await expect(sheet).toBeVisible()
  await expect.poll(() => sheet.evaluate(box => box.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(turn).toBeFocused()

  await about.getByRole('button', { name: 'Open Scan dependencies in Quests' }).click()
  expect(page.url()).toContain('#/quests')
  expect(errors).toEqual([])
})

test('BrewQuest reads a note with Claude Code, read-only, and files its draft under the realm’s quests with waits', async () => {
  await brewQuestDrafts(home, {
    understood: 'Plan the threat model.',
    groups: [
      {
        parent: { new: 'Threat model review' },
        why: 'One review.',
        quests: [
          { key: 'q1', title: 'List the attack surface', summary: 'Know what could go wrong.', priority: 'high', difficulty: 'medium', points: 5, criteria: ['Every entry point is listed'], sources: [{ note: 'Threat model', quote: 'What could go wrong.' }] },
          { key: 'q2', title: 'Rank the threats', priority: 'mid', difficulty: 'light', points: 2, waitsFor: ['q1'], doubts: ['Which scale to rank by?'] },
        ],
      },
    ],
    questions: ['Is the mobile app in scope?'],
    files: ['CLAUDE.md'],
  })
  // The test before leaves on Quests, from the note's link to its quest.
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.getByRole('navigation', { name: 'Notes' }).getByRole('button', { name: /^Threat model/ }).click()
  await page.getByRole('button', { name: 'Turn into quests…' }).click()
  const sheet = page.getByRole('dialog', { name: 'Turn Threat model into quests' })
  await expect(sheet.getByText('Read as: Plan the threat model.')).toBeVisible()
  await expect(sheet.getByText('Is the mobile app in scope?')).toBeVisible()
  await expect(sheet.getByLabel('Quest 1 effort')).toHaveValue('5')
  await sheet.getByRole('button', { name: 'Details for quest 2' }).click()
  await expect(sheet.getByText('Waits for List the attack surface.')).toBeVisible()
  await sheet.getByLabel('Quest 2 effort').selectOption('3')
  await sheet.getByRole('button', { name: 'File 3 quests' }).click()
  await expect(sheet).toBeHidden()

  const calls = await readFile(join(home, 'claude-calls'), 'utf8')
  expect(calls).toContain('--agent\nqueue-tea:brewquest\n--disallowedTools\nBash,Edit,MultiEdit,Write,NotebookEdit,WebFetch,WebSearch,Agent,Task\n')
  type Filed = { id: string; title: string; parentIds: string[]; blockedBy: string[]; description: string; priority: string }
  await expect.poll(async () => ((await record()).tasks as Filed[]).slice(-3).map(task => task.title)).toEqual(['Threat model review', 'List the attack surface', 'Rank the threats'])
  const [parent, first, second] = ((await record()).tasks as Filed[]).slice(-3)
  expect(first!.parentIds).toEqual([parent!.id])
  expect(first!.priority).toBe('high')
  expect(first!.description).toContain('Know what could go wrong.')
  expect(first!.description).toContain('> What could go wrong.')
  expect(second!.blockedBy).toEqual([first!.id])
  expect(second!.description).toContain("Effort: 3 points (BrewQuest's estimate).")
  expect(second!.description).toContain('- Which scale to rank by?')
  expect(await readFile(join(notesDir(), 'Threat model.md'), 'utf8')).toMatch(/quests: .*"key":"d-[0-9a-z]+\.q2","under":"/)
  const kept = JSON.parse(await readFile(join(home, '.queue-tea/brewquest', `${KEY}.json`), 'utf8'))
  expect(kept[0]).toMatchObject({ by: 'claude', proposed: 2, filed: 2, changed: [{ title: 'Rank the threats', field: 'points', from: '2', to: '3' }] })
  expect(errors).toEqual([])
})

test('⇧⌘N from another screen opens Notes on a new Untitled note', async () => {
  await page.keyboard.press('Meta+3')
  expect(page.url()).toContain('#/quests')

  await page.keyboard.press('Meta+Shift+N')

  await expect(page.getByLabel('Title *')).toHaveValue('Untitled')
  expect(page.url()).toContain('#/notes')
  expect(await noteFiles()).toHaveLength(3)
})

test('narrower windows float the inspector behind Details, then put the list in a drawer', async () => {
  await page.setViewportSize({ width: 1000, height: 900 })
  await expect(page.getByRole('complementary', { name: 'About this note' })).toBeHidden()
  await page.getByRole('button', { name: 'Details' }).click()
  await expect(page.getByRole('complementary', { name: 'About this note' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('complementary', { name: 'About this note' })).toBeHidden()

  await page.setViewportSize({ width: 760, height: 900 })
  await expect(page.getByLabel('Search notes')).toBeHidden()
  // The way back to the list goes like every other page's: "‹ Notes", named
  // "Back to Notes", a full target in the editor's own head, on its panel.
  const back = page.getByRole('button', { name: 'Back to Notes', exact: true })
  await expect(back).toHaveText('‹ Notes')
  await expect(page.locator('.nt-editor.panel .nt-head').getByRole('button', { name: 'Back to Notes', exact: true })).toBeVisible()
  expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(28)
  await back.click()
  await expect(page.getByLabel('Jot an idea')).toBeFocused()
  await page.getByRole('navigation', { name: 'Notes' }).getByRole('button', { name: /^Threat model/ }).click()
  await expect(page.getByLabel('Title *')).toHaveValue('Threat model')
  await expect(page.getByLabel('Search notes')).toBeHidden()
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(errors).toEqual([])
})

test('⌘E reads the note, and ticking a box there writes [x] into the file', async () => {
  await page.getByRole('navigation', { name: 'Notes' }).getByRole('button', { name: /^Bug Bounty Helper/ }).click()
  await page.keyboard.press('Meta+e')

  await expect(page.getByRole('button', { name: 'Read', pressed: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Threat model' }).first()).toBeVisible()
  await page.getByLabel('Done: Scan dependencies').check()
  await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible()

  const made = (await noteFiles()).find(name => name.startsWith('n-') && name !== 'Threat model.md')!
  const files = await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))
  expect(files.some(text => text.includes('- [x] Scan dependencies'))).toBe(true)
  expect(made).toBeTruthy()
  await page.keyboard.press('Meta+e')
  await expect(page.getByRole('combobox', { name: 'Note' })).toBeVisible()
  expect(errors).toEqual([])
})

test('History previews an earlier save, restores it on disk, and keeps the replaced text recoverable', async () => {
  const body = page.getByRole('combobox', { name: 'Note' })
  const original = await body.inputValue()
  const changed = original + '\n\nA history recovery checkpoint.'
  // Find this note by its front matter, leaving the other test notes alone.
  let file = ''
  for (const name of await noteFiles()) {
    if ((await readFile(join(notesDir(), name), 'utf8')).includes('title: "Bug Bounty Helper"')) file = name
  }
  expect(file).not.toBe('')
  const quests = (await readFile(join(notesDir(), file), 'utf8')).split('\n').find(line => line.startsWith('quests:'))
  await body.fill(changed)
  // Opening History immediately flushes the pending autosave through IPC.
  await page.getByRole('button', { name: 'History', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'History of Bug Bounty Helper' })
  const versions = sheet.getByRole('list', { name: 'Saved versions' }).getByRole('button')
  await expect(sheet.getByText('This is the current version.')).toBeVisible()
  await versions.nth(1).click()
  await expect(sheet.getByLabel('Saved note text')).toHaveText(original)
  await page.setViewportSize({ width: 760, height: 900 })
  // Polled: the narrow layout applies a frame or two after the resize.
  await expect.poll(() => sheet.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.screenshot({ path: '/private/tmp/queue-tea-notes-history-760.png' })
  await sheet.getByRole('button', { name: 'Restore this version' }).click()
  await expect(sheet).toBeHidden()
  await expect(body).toHaveValue(original)
  await expect(page.getByText('Version restored. The replaced note is in History.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'History', exact: true })).toBeFocused()
  const text = await readFile(join(notesDir(), file), 'utf8')
  expect(text).toContain('\n---\n' + original)
  expect(text.split('\n').find(line => line.startsWith('quests:'))).toBe(quests)
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await versions.nth(1).click()
  await expect(sheet.getByLabel('Saved note text')).toHaveText(changed)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.screenshot({ path: '/private/tmp/queue-tea-notes-history-1440.png' })
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  expect(errors).toEqual([])
})

test('a template, folder move, rename and pin survive reopening, with links still opening', async () => {
  await page.getByRole('button', { name: 'New note', exact: true }).click()
  const templates = page.getByRole('group', { name: 'Start from a template' })
  await templates.getByRole('button', { name: 'Bug', exact: true }).click()
  const body = page.getByRole('combobox', { name: 'Note' })
  await expect(body).toHaveValue(/## Steps to reproduce/)
  await expect(page.getByLabel('Type', { exact: true })).toHaveValue('bug')
  await page.getByLabel('Title *').fill('Incident review')
  await page.getByLabel('Title *').press('Tab')
  await body.fill('## Steps to reproduce\n\nSee [[Threat model]].\n\n- [ ] Reproduce')
  await page.getByLabel('Folder', { exact: true }).fill('Incidents')
  await page.getByLabel('Folder', { exact: true }).press('Tab')
  await expect(page.getByRole('region', { name: 'Incidents' })).toBeVisible()
  await page.getByRole('button', { name: 'Rename the folder Incidents' }).click()
  const dialog = page.getByRole('dialog', { name: 'Rename Incidents' })
  await dialog.getByLabel('Folder name *').fill('Casebook')
  await dialog.getByRole('button', { name: 'Rename folder', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByLabel('Folder', { exact: true })).toHaveValue('Casebook')
  await page.getByRole('button', { name: 'Pin note', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Pinned', exact: true }).getByRole('button', { name: /^Incident review/ })).toBeVisible()

  const saved = async () => {
    const files = await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))

    return files.find(text => text.includes('title: "Incident review"')) ?? ''
  }
  await expect.poll(saved).toContain('type: "bug"')
  await expect.poll(saved).toContain('folder: "Casebook"')
  await expect.poll(saved).toContain('pinned: true')
  await expect.poll(saved).toContain('[[Threat model]]')

  await page.reload()
  await expect(page.getByLabel('Title *')).toHaveValue('Incident review')
  await expect(page.getByLabel('Type', { exact: true })).toHaveValue('bug')
  await expect(page.getByLabel('Folder', { exact: true })).toHaveValue('Casebook')
  await page.getByRole('button', { name: 'Unpin note', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Casebook' }).getByRole('button', { name: /^Incident review/ })).toBeVisible()
  await page.getByRole('button', { name: 'Read', exact: true }).click()
  await page.locator('.nt-read').getByRole('button', { name: 'Threat model', exact: true }).click()
  await expect(page.getByLabel('Title *')).toHaveValue('Threat model')
  await expect(page.getByRole('complementary', { name: 'About this note' }).getByRole('button', { name: 'Incident review', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('the palette jots into Inbox from Home and finds and opens a note by its text', async () => {
  await page.keyboard.press('Meta+1')
  await page.keyboard.press('Meta+k')
  let palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('Palette capture')
  await palette.getByRole('option', { name: '+ Jot "Palette capture" into Inbox' }).click()
  await expect(page.getByText('Jotted “Palette capture” into Inbox.')).toBeVisible()
  expect(page.url()).toContain('#/home')
  const files = await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))
  expect(files.some(text => text.includes('title: "Palette capture"') && text.includes('folder: "Inbox"'))).toBe(true)

  await page.keyboard.press('Meta+k')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('could go wrong')
  await expect(palette.getByRole('option', { name: /Threat model/ })).toBeVisible()
  await palette.getByRole('combobox').press('Enter')
  await expect(page.getByLabel('Title *')).toHaveValue('Threat model')
  expect(page.url()).toContain('#/notes')
  expect(errors).toEqual([])
})

test('the palette offers New note from Quests and opens a title match with ⌘Return', async () => {
  await page.keyboard.press('Meta+3')
  await page.keyboard.press('Meta+k')
  let palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('new note')
  const newNote = palette.getByRole('option', { name: /^New note/ })
  await expect(newNote).toContainText(process.platform === 'darwin' ? '⇧⌘N' : 'Ctrl+Shift+N')
  await newNote.click()
  await expect(page.getByLabel('Title *')).toHaveValue('Untitled 2')

  await page.keyboard.press('Meta+1')
  await page.keyboard.press('Meta+k')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('Palette capture')
  await expect(palette.getByRole('option', { name: 'Palette capture', exact: true })).toBeVisible()
  await page.screenshot({ path: '/private/tmp/notes-command-palette-wide.png' })
  await palette.getByRole('combobox').press('Meta+Enter')
  await expect(page.getByLabel('Title *')).toHaveValue('Palette capture')

  await page.setViewportSize({ width: 760, height: 900 })
  await page.keyboard.press('Meta+k')
  palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('could go wrong')
  await expect(palette.getByRole('option', { name: /Threat model/ })).toBeVisible()
  await page.screenshot({ path: '/private/tmp/notes-command-palette-narrow.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await palette.getByRole('combobox').press('Escape')
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(errors).toEqual([])
})

test('the picker links a quest by id, saves it in Markdown and opens that quest from Read', async () => {
  const linked = (await record()).tasks.find((task: { title: string }) => task.title === 'Write the report') as { id: string; title: string }
  const body = page.getByRole('combobox', { name: 'Note' })
  const original = await body.inputValue()
  await body.fill(`${original}\n\nSee [[Write`)
  await expect(page.getByRole('option', { name: 'Write the report, quest, waiting' })).toBeVisible()
  await body.press('Enter')
  await expect(body).toHaveValue(`${original}\n\nSee [[quest:${linked.id}|Write the report]]`)
  await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible()
  const files = await Promise.all((await noteFiles()).map(name => readFile(join(notesDir(), name), 'utf8')))
  expect(files.some(text => text.includes(`[[quest:${linked.id}|Write the report]]`))).toBe(true)

  await page.getByRole('button', { name: 'Read', exact: true }).click()
  const read = page.getByRole('article')
  const link = read.getByRole('button', { name: 'Open Write the report in Quests, waiting' })
  await expect(link).toBeVisible()
  await expect(read.getByText('○ Waiting')).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('quest-links.png') })
  await link.click()
  expect(page.url()).toContain('#/quests')
  await expect(page.getByRole('complementary', { name: 'Quest details' }).getByRole('heading', { name: 'Write the report' })).toBeVisible()
  expect(errors).toEqual([])
})

test("a note's title and headings draw their figures from Nunito Sans, not Marcellus' I and O", async () => {
  await page.keyboard.press('Meta+6')
  const capture = page.getByLabel('Jot an idea')
  await capture.fill('Note 1')
  await capture.press('Meta+Enter')
  await expect(page.getByLabel('Title *')).toHaveValue('Note 1')
  const body = page.getByRole('combobox', { name: 'Note' })
  await body.fill('## Step 1 of 30')
  await expect(page.getByText(/^Saved \d\d:\d\d$/)).toBeVisible()

  const title = await drawnFaces(page, '#nt-title')
  expect(title).toEqual({ body: 1, title: 5, figures: 1 })

  await page.getByRole('button', { name: 'Read', exact: true }).click()
  await expect(page.locator('.nt-md-h')).toHaveText('Step 1 of 30')
  const heading = await drawnFaces(page, '.nt-md-h')
  expect(heading.body).toBe(heading.figures)
  expect(heading.title).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Write', exact: true }).click()
  expect(errors).toEqual([])
})

// Esc in the note works as in every page's details: in a text field it goes
// to the note's title, and from there, or from a select or a button, back to
// the list, on the open note's row; below 900 px it opens the list's drawer.
test('Esc in the note goes to its title, then back to the list, at every width', async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => {
    window.location.hash = '#/notes'
  })
  const list = page.getByRole('navigation', { name: 'Notes' })
  await list.getByRole('button', { name: /^Threat model/ }).click()
  const title = page.getByLabel('Title *')
  await expect(title).toHaveValue('Threat model')
  const row = page.locator('.nt-item[aria-current="true"]')
  const body = page.getByRole('combobox', { name: 'Note' })

  for (const width of [1440, 1100]) {
    await page.setViewportSize({ width, height: 900 })
    await body.focus()
    await page.keyboard.press('Escape')
    await expect(title).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(row).toBeFocused()
    await expect(row).toContainText('Threat model')

    await page.getByRole('button', { name: 'History', exact: true }).focus()
    await page.keyboard.press('Escape')
    await expect(row).toBeFocused()
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByLabel('Type').focus()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()

  await page.setViewportSize({ width: 760, height: 900 })
  await expect(page.getByLabel('Search notes')).toBeHidden()
  await body.focus()
  await page.keyboard.press('Escape')
  await expect(title).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Search notes')).toBeVisible()
  await expect(row).toBeFocused()
  await expect(title).toHaveValue('Threat model')

  await page.setViewportSize({ width: 1440, height: 900 })
  expect(errors).toEqual([])
})
