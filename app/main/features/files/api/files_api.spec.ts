import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile as fsRead, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { emptyRecord } from '../../../../../hooks/shared/records/data/datasources/record_source'
import type { Reply } from '../../../../shared/engine_api'
import type { Place } from '../../../../shared/files'
import { createLogger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { reply } from '../../../core/reply'
import { nodeHost } from '../../../core/node_host'
import * as mac from '../../../core/platform/mac'
import { makeTask } from '../../tasks/api/fixtures'
import { filesApi } from './files_api'

const KEY = 'demo-abc123'
const HERE: Place = { realm: KEY, questId: null }
const QUEST: Place = { realm: KEY, questId: 'q-1' }
const run = promisify(execFile)

let home: string
let folder: string
let tree: string
let trashed: string[]
let revealed: string[]
let opened: string[]
let moved: [string, string | null][]
let api: ReturnType<typeof filesApi>

const git = async (cwd: string, ...args: string[]) => (await run('git', args, { cwd })).stdout.trim()
const data = <T>(answer: Reply<T>): T => {
  if (!answer.ok) throw new Error(`should succeed: ${answer.error.message}`)

  return answer.data
}
const refused = <T>(answer: Reply<T>): string => (answer.ok ? 'was not refused' : answer.error.message)
const textOf = async (path: string, place = HERE) => {
  const read = data(await api.readFile(place, path))
  if (read.kind !== 'text') throw new Error(`should be text: ${read.kind}`)

  return read
}

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-files-')))
  folder = join(home, 'repo')
  tree = join(home, 'tree')
  await mkdir(join(home, '.queue-tea/projects'), { recursive: true })
  await mkdir(join(folder, 'src/deep'), { recursive: true })
  await git(folder, 'init', '-q', '-b', 'main')
  for (const [name, value] of [['core.autocrlf', 'false'], ['user.email', 'test@example.com'], ['user.name', 'Test']] as const) await git(folder, 'config', name, value)
  await writeFile(join(folder, '.gitignore'), 'dist/\n*.tmp\n')
  await writeFile(join(folder, 'src/a.ts'), 'export const a = 1\nexport const b = 2\n')
  await writeFile(join(folder, 'src/old.ts'), 'one\ntwo\nthree\nfour\nfive\n')
  await writeFile(join(folder, 'read me.md'), '# Hi\n')
  await git(folder, 'add', '.')
  await git(folder, 'commit', '-q', '-m', 'first')
  await git(folder, 'worktree', 'add', '-q', '-b', 'task/q-1', tree)
  await mkdir(join(folder, 'dist'))
  await writeFile(join(folder, 'dist/out.js'), 'const a = 1\n')
  await writeFile(join(home, 'secret.txt'), 'outside\n')
  await writeFile(join(home, '.queue-tea/projects', `${KEY}.json`), JSON.stringify({ ...emptyRecord('demo', folder), tasks: [makeTask({ id: 'q-1', state: 'current', branch: 'task/q-1', baseBranch: 'main', worktreePath: tree })] }))
  trashed = []
  revealed = []
  opened = []
  moved = []
  const log = createLogger('dev', () => {})
  api = filesApi({
    host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })),
    home, log, now: () => 1_000, offsetMinutes: () => 0, newId: () => 'q', terminal: async () => 'terminal', launcher: mac, copy: () => {},
    trash: async path => { trashed.push(path) },
    reveal: path => { revealed.push(path) },
    openOutside: async path => { opened.push(path); return '' },
    moved: (_place, from, to) => { moved.push([from, to]) },
  })
})
afterEach(() => rm(home, { recursive: true, force: true, maxRetries: 5 }))

describe('looking around', () => {
  it('knows where a file is for what runs it, in a quest’s own folder too', async () => {
    expect(await api.locate(HERE, 'src/a.ts')).toMatchObject({ full: join(folder, 'src/a.ts'), realmFolder: folder })
    expect(await api.locate({ realm: KEY, questId: 'q-1' }, 'src/a.ts')).toMatchObject({ full: join(tree, 'src/a.ts'), folder: tree, realmFolder: folder })
    await expect(api.locate(HERE, 'src')).rejects.toThrow(MESSAGES.fileGone('src'))
  })

  it('lists a folder, marks what git ignores, and never shows git’s own folder', async () => {
    const { entries } = data(await api.readFolder(HERE, ''))
    expect(entries.sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: '.gitignore', kind: 'file', isIgnored: false },
      { name: 'dist', kind: 'folder', isIgnored: true },
      { name: 'read me.md', kind: 'file', isIgnored: false },
      { name: 'src', kind: 'folder', isIgnored: false },
    ])
    expect(data(await api.readFolder(HERE, 'src')).entries.map(entry => entry.name).sort()).toEqual(['a.ts', 'deep', 'old.ts'])
  })

  it('knows a quest’s own folder and branch from the realm’s', async () => {
    expect(data(await api.readPlace(HERE))).toEqual({ folder, branch: 'main', isRepo: true, working: null })
    expect(data(await api.readPlace(QUEST))).toMatchObject({ folder: tree, branch: 'task/q-1' })
    expect(refused(await api.readPlace({ realm: KEY, questId: 'gone' }))).toBe(MESSAGES.fileQuestGone)
  })

  it('finds every file by name, but none that git ignores', async () => {
    expect(data(await api.listFiles(HERE)).paths.sort()).toEqual(['.gitignore', 'read me.md', 'src/a.ts', 'src/old.ts'])
  })

  it('works in a folder that is no repository', async () => {
    await rm(join(folder, '.git'), { recursive: true, force: true })
    await mkdir(join(folder, 'node_modules/x'), { recursive: true })
    await writeFile(join(folder, 'node_modules/x/a.js'), 'export const a\n')
    expect(data(await api.listFiles(HERE)).paths).not.toContain('node_modules/x/a.js')
    expect(data(await api.searchFiles(HERE, { text: 'const a', isRegex: false, isCaseSensitive: true, isWholeWord: false })).hits.map(hit => hit.path).sort()).toEqual(['dist/out.js', 'src/a.ts'])
    expect(data(await api.readChanges(HERE))).toEqual({ branch: null, base: null, files: [] })
  })
})

describe('reading', () => {
  it('gives text with its stamp, and bytes for what isn’t text', async () => {
    expect(await textOf('src/a.ts')).toMatchObject({ text: 'export const a = 1\nexport const b = 2\n', isReadOnly: false })
    await writeFile(join(folder, 'logo.png'), Buffer.from([0x89, 0x50, 0, 1]))
    expect(data(await api.readFile(HERE, 'logo.png'))).toMatchObject({ kind: 'bytes', data: Buffer.from([0x89, 0x50, 0, 1]).toString('base64'), bytes: 4 })
    await writeFile(join(folder, 'latin.txt'), Buffer.from([0x63, 0x61, 0x66, 0xe9]))
    expect(data(await api.readFile(HERE, 'latin.txt')).kind).toBe('bytes')
  })

  it('keeps a byte order mark and the line endings as they are', async () => {
    await writeFile(join(folder, 'bom.txt'), '\uFEFFa\r\nb\r\n')
    expect((await textOf('bom.txt')).text).toBe('\uFEFFa\r\nb\r\n')
  })

  it('says a file is gone, and that a folder isn’t a file', async () => {
    expect(refused(await api.readFile(HERE, 'nope.ts'))).toBe(MESSAGES.fileGone('nope.ts'))
    expect(refused(await api.readFile(HERE, 'src'))).toBe(MESSAGES.fileGone('src'))
  })
})

describe('which of several files there is', () => {
  it('gives the first that is a file for each list, and none where there is none', async () => {
    expect(data(await api.firstThere(HERE, [['src/b.ts', 'src/old.ts', 'src/a.ts'], ['src', 'src/deep'], [], ['read me.md']]))).toEqual(['src/old.ts', null, null, 'read me.md'])
  })

  it('looks at nothing outside the folder or in git’s own', async () => {
    expect(data(await api.firstThere(HERE, [['../secret.txt'], ['.git/config'], [''], [join(home, 'secret.txt')]]))).toEqual([null, null, null, null])
  })

  it('refuses what isn’t lists of paths, and too many', async () => {
    for (const bad of [null, 'src/a.ts', [null], [[1]], Array.from({ length: 61 }, () => []), [Array.from({ length: 41 }, () => 'a')]]) expect(refused(await api.firstThere(HERE, bad))).toBe(MESSAGES.badValue)
  })
})

describe('staying inside the folder', () => {
  const calls: [string, (path: string) => Promise<Reply<unknown>>][] = [
    ['read', path => api.readFile(HERE, path)],
    ['list', path => api.readFolder(HERE, path)],
    ['save', path => api.saveFile(HERE, path, 'x', null)],
    ['make', path => api.makeFile(HERE, path, 'file')],
    ['move from', path => api.moveFile(HERE, path, 'x.ts')],
    ['move to', path => api.moveFile(HERE, 'src/a.ts', path)],
    ['trash', path => api.trashFile(HERE, path)],
    ['run', path => reply(createLogger('dev', () => {}), 'no', () => api.locate(HERE, path))],
    ['show', path => api.showFile(HERE, path, 'open')],
    ['compare', path => api.readSides(HERE, path, null)],
    ['compare from', path => api.readSides(HERE, 'src/a.ts', path)],
  ]
  it.each(calls)('refuses to %s anything named with .., a drive or git’s folder', async (_, call) => {
    for (const path of ['../secret.txt', 'src/../../secret.txt', '/etc/hosts', 'C:/Windows/win.ini', '.git/config']) expect(refused(await call(path))).toBe(MESSAGES.filePath)
    expect(trashed.concat(opened)).toEqual([])
    expect(await fsRead(join(home, 'secret.txt'), 'utf8')).toBe('outside\n')
  })

  it.each(calls.slice(0, -1))('refuses to %s through a link that leads out', async (_, call) => {
    // A junction needs no rights on Windows.
    await symlink(home, join(folder, 'way-out'), 'junction')
    expect(refused(await call('way-out/secret.txt'))).toBe(MESSAGES.fileOutside)
    expect(await fsRead(join(home, 'secret.txt'), 'utf8')).toBe('outside\n')
  })

  it.each(calls.slice(0, -1))('refuses to %s through a link into git’s folder', async (_, call) => {
    await symlink(join(folder, '.git'), join(folder, 'way-in'), 'junction')
    expect(refused(await call('way-in/config'))).toBe(MESSAGES.fileOutside)
  })

  it('says what a path really leads to', async () => {
    await symlink(join(folder, 'src'), join(folder, 'other'), 'junction')
    expect(await api.realOf(HERE, 'other/a.ts')).toBe('src/a.ts')
    expect(await api.realOf(HERE, 'not/there.ts')).toBe(null)
  })

  it('makes nothing through a link that leads nowhere', async () => {
    await symlink(join(home, 'not yet'), join(folder, 'way-out'), 'junction')
    for (const path of ['way-out', 'way-out/new.txt']) expect(refused(await api.saveFile(HERE, path, 'x', null))).toBe(MESSAGES.fileOutside)
    expect(await readdir(home)).not.toContain('not yet')
  })
})

describe('saving', () => {
  it('writes the text exactly, leaves nothing beside it, and hands back the new stamp', async () => {
    const { stamp } = await textOf('src/a.ts')
    const saved = data(await api.saveFile(HERE, 'src/a.ts', 'a\r\nb', stamp))
    expect(await fsRead(join(folder, 'src/a.ts'), 'utf8')).toBe('a\r\nb')
    expect(saved).toEqual({ kind: 'saved', stamp: (await textOf('src/a.ts')).stamp })
    expect((await readdir(join(folder, 'src'))).sort()).toEqual(['a.ts', 'deep', 'old.ts'])
  })

  it('never writes over a file that changed since it was read', async () => {
    const { stamp } = await textOf('src/a.ts')
    await writeFile(join(folder, 'src/a.ts'), 'someone else\n')
    expect(data(await api.saveFile(HERE, 'src/a.ts', 'mine\n', stamp))).toMatchObject({ kind: 'changed', text: 'someone else\n' })
    expect(await fsRead(join(folder, 'src/a.ts'), 'utf8')).toBe('someone else\n')
  })

  it('says a file was deleted meanwhile, and one that appeared where a new one was to go', async () => {
    const { stamp } = await textOf('src/a.ts')
    await rm(join(folder, 'src/a.ts'))
    expect(data(await api.saveFile(HERE, 'src/a.ts', 'mine\n', stamp))).toEqual({ kind: 'changed', text: null, stamp: null, isGone: true })
    expect(data(await api.saveFile(HERE, 'src/old.ts', 'mine\n', null))).toMatchObject({ kind: 'changed', text: 'one\ntwo\nthree\nfour\nfive\n' })
    expect(data(await api.saveFile(HERE, 'src/a.ts', 'mine\n', null)).kind).toBe('saved')
  })

  it('takes a save it already made as saved', async () => {
    const { stamp } = await textOf('src/a.ts')
    data(await api.saveFile(HERE, 'src/a.ts', 'mine\n', stamp))
    expect(data(await api.saveFile(HERE, 'src/a.ts', 'mine\n', stamp)).kind).toBe('saved')
  })
})

describe('making, moving and throwing away', () => {
  it('makes a file and a folder, but not over another', async () => {
    data(await api.makeFile(HERE, 'src/new.ts', 'file'))
    data(await api.makeFile(HERE, 'src/more', 'folder'))
    expect(refused(await api.makeFile(HERE, 'src/a.ts', 'file'))).toBe(MESSAGES.fileTaken('a.ts'))
    expect((await textOf('src/a.ts')).text).toContain('export')
  })

  it('renames, also only the case of a name, but never onto another file or into itself', async () => {
    data(await api.moveFile(HERE, 'src/a.ts', 'src/A.ts'))
    expect(moved).toEqual([['src/a.ts', 'src/A.ts']])
    expect(await readdir(join(folder, 'src'))).toContain('A.ts')
    expect(refused(await api.moveFile(HERE, 'src/A.ts', 'src/old.ts'))).toBe(MESSAGES.fileTaken('old.ts'))
    expect(refused(await api.moveFile(HERE, 'src', 'src/deep/src'))).toBe(MESSAGES.fileIntoItself)
  })

  it('sends a file to the trash, never deleting it itself', async () => {
    data(await api.trashFile(HERE, 'src/a.ts'))
    expect(moved).toEqual([['src/a.ts', null]])
    expect(trashed).toEqual([join(folder, 'src/a.ts')])
    expect(refused(await api.trashFile(HERE, ''))).toBe(MESSAGES.filePath)
  })

  it('opens a document outside, but not a program', async () => {
    data(await api.showFile(HERE, 'read me.md', 'open'))
    expect(opened).toEqual([join(folder, 'read me.md')])
    await writeFile(join(folder, 'run.BAT'), '')
    for (const name of ['run.BAT', 'a.pif', 'a.vbe', 'a.msc', 'a.url', 'a.scf', 'a.application', 'a.appref-ms', 'a.py', 'a.pyw']) expect(refused(await api.showFile(HERE, name, 'open'))).toBe(MESSAGES.fileRuns)
    data(await api.showFile(HERE, 'run.BAT', 'reveal'))
    expect(revealed).toEqual([join(folder, 'run.BAT')])
  })
})

describe('searching', () => {
  const find = async (over: object) => api.searchFiles(HERE, { text: 'const', isRegex: false, isCaseSensitive: false, isWholeWord: false, ...over })
  it('finds the lines, in new files too, but not in ignored ones', async () => {
    await writeFile(join(folder, 'src/new.ts'), 'CONST c\n')
    expect(data(await find({})).hits).toEqual([
      { path: 'src/a.ts', line: 1, column: 8, text: 'export const a = 1' },
      { path: 'src/a.ts', line: 2, column: 8, text: 'export const b = 2' },
      { path: 'src/new.ts', line: 1, column: 1, text: 'CONST c' },
    ])
    expect(data(await find({ isCaseSensitive: true })).hits).toHaveLength(2)
    expect(data(await find({ text: 'nowhere at all' }))).toEqual({ hits: [], isCut: false })
  })

  it('gives the column in characters, also after an accented letter', async () => {
    await writeFile(join(folder, 'src/new.ts'), 'é日 const c\n')
    expect(data(await find({ text: 'const c' })).hits).toEqual([{ path: 'src/new.ts', line: 1, column: 4, text: 'é日 const c' }])
  })

  it('takes a pattern, says when it can’t be read, and never reads the words as an option', async () => {
    expect(data(await find({ text: 'const [ab] ', isRegex: true })).hits).toHaveLength(2)
    expect(refused(await find({ text: '(', isRegex: true }))).toBe(MESSAGES.badPattern)
    expect(data(await find({ text: '--open-files-in-pager=calc' })).hits).toEqual([])
    expect(refused(await find({ text: '' }))).toBe(MESSAGES.searchText)
  })
})

describe('what changed', () => {
  it('counts a quest’s commits, edits and new files from where its branch began', async () => {
    await writeFile(join(tree, 'src/a.ts'), 'export const a = 1\nexport const b = 3\nexport const c = 4\n')
    await git(tree, 'mv', 'src/old.ts', 'src/moved.ts')
    await git(tree, 'commit', '-q', '-am', 'second')
    await writeFile(join(tree, 'src/new.ts'), 'x\n')
    await rm(join(tree, 'read me.md'))
    // Main moving on isn't the quest's change.
    await writeFile(join(folder, 'other.ts'), 'x\n')
    await git(folder, 'add', '.')
    await git(folder, 'commit', '-q', '-m', 'main moves')
    expect(data(await api.readChanges(QUEST))).toEqual({
      branch: 'task/q-1',
      base: 'main',
      files: [
        { path: 'read me.md', from: null, kind: 'removed', added: 0, removed: 1 },
        { path: 'src/a.ts', from: null, kind: 'changed', added: 2, removed: 1 },
        { path: 'src/moved.ts', from: 'src/old.ts', kind: 'moved', added: 0, removed: 0 },
        { path: 'src/new.ts', from: null, kind: 'added', added: null, removed: null },
      ],
    })
    expect(data(await api.readSides(QUEST, 'src/a.ts', null))).toEqual({ before: 'export const a = 1\nexport const b = 2\n', after: 'export const a = 1\nexport const b = 3\nexport const c = 4\n', isBinary: false })
    expect(data(await api.readSides(QUEST, 'src/moved.ts', 'src/old.ts')).before).toBe('one\ntwo\nthree\nfour\nfive\n')
    expect(data(await api.readSides(QUEST, 'src/new.ts', null))).toEqual({ before: null, after: 'x\n', isBinary: false })
    expect(data(await api.readSides(QUEST, 'read me.md', null))).toEqual({ before: '# Hi\n', after: null, isBinary: false })
  })

  it('counts from the last commit in the realm’s own folder', async () => {
    expect(data(await api.readChanges(HERE)).files).toEqual([])
    await writeFile(join(folder, 'src/a.ts'), 'x\n')
    expect(data(await api.readChanges(HERE))).toMatchObject({ base: 'HEAD', files: [{ path: 'src/a.ts', added: 1, removed: 2 }] })
  })
})

describe('history, for a helper that answers', () => {
  const none = () => false

  it('lists the newest commits with their day and subject', async () => {
    const [first] = data(await api.readCommits(HERE, 5))
    expect(first).toMatchObject({ subject: 'first' })
    expect(first?.hash).toMatch(/^[0-9a-f]{7,}$/)
    expect(first?.day).toMatch(/^\d{4}-\d\d-\d\d$/)
  })

  it('shows what a commit changed, or one file of it', async () => {
    const { hash } = data(await api.readCommits(HERE, 1))[0]!
    const whole = data(await api.readDiff(HERE, { commit: hash, path: null }, none))
    expect(whole.files).toContain('src/a.ts')
    expect(whole.text).toContain('+export const a = 1')
    const one = data(await api.readDiff(HERE, { commit: hash, path: 'src/old.ts' }, none))
    expect(one.text).toContain('+three')
    expect(one.text).not.toContain('const a')
  })

  it("shows a quest's changes since its branch left, and names a new file git doesn't know", async () => {
    await writeFile(join(tree, 'src/a.ts'), 'export const a = 9\n')
    await writeFile(join(tree, 'src/new.ts'), 'new\n')
    const { text, files } = data(await api.readDiff(QUEST, { commit: null, path: null }, none))
    expect(text).toContain('+export const a = 9')
    expect(files).toEqual(['src/a.ts', 'src/new.ts'])
  })

  it('never shows the lines of a file that is to be left out', async () => {
    await writeFile(join(tree, '.env'), 'TOKEN=hunter2\n')
    await git(tree, 'add', '.env')
    const { text, left } = data(await api.readDiff(QUEST, { commit: null, path: null }, path => path === '.env'))
    expect(text).not.toContain('hunter2')
    expect(left).toBe(1)
    expect(data(await api.readDiff(QUEST, { commit: null, path: '.env' }, path => path === '.env')).text).not.toContain('hunter2')
  })

  it('never shows such a file through the folder that took another file’s place', async () => {
    await rm(join(tree, 'src/old.ts'))
    await mkdir(join(tree, 'src/old.ts'))
    await writeFile(join(tree, 'src/old.ts/.env'), 'KEY=hunter2\n')
    await git(tree, 'add', '-A')
    for (const path of [null, 'src/old.ts']) {
      const { text } = data(await api.readDiff(QUEST, { commit: null, path }, name => name.endsWith('.env')))
      expect(text).toContain('-three')
      expect(text).not.toContain('hunter2')
    }
  })

  it('takes only a commit for a commit', async () => {
    for (const commit of ['--output=x', 'main', 'abc', '../x']) expect(refused(await api.readDiff(HERE, { commit, path: null }, none)), commit).toBe(MESSAGES.noCommit)
    expect(refused(await api.readDiff(HERE, { commit: 'deadbeef', path: null }, none))).toBe(MESSAGES.noCommit)
  })
})
