import { expect, test } from 'claude-code/testing'

import { logFileIn } from '../../../hooks/features/tasks/domain/services/task_rules'

import { addRow, escapeCell, writeDocsLog } from '../../../hooks/features/tasks/data/datasources/docs_log_source'
import type { DocsRow } from '../../../hooks/features/tasks/domain/repositories/task_log_repository'
import { memoryHost } from '../../helpers'

const ROW: DocsRow = {
  title: 'Retry button on the scan page',
  priority: 'high',
  expected: 'light',
  actual: 'medium',
  minutes: 84,
  branch: 'task/retry-button-scan-page',
}

const HEAD = [
  '# Task Log',
  '',
  'Every task finished in this project, newest first. Written by Queue-tea.',
  '',
].join('\n')
const TABLE = ['| Task | Priority | Difficulty | Time | Branch |', '| --- | --- | --- | --- | --- |']

test('a new log gets the heading, intro, date and row', () => {
  expect(addRow(null, ROW, '2026-10-21')).toBe(
    [
      HEAD,
      '## 2026-10-21',
      '',
      ...TABLE,
      '| Retry button on the scan page | High | Light → Medium | 1h 24m | `task/retry-button-scan-page` |',
      '',
    ].join('\n'),
  )
})

test('a second task the same day goes first under that date', () => {
  const once = addRow(null, ROW, '2026-10-21')
  const twice = addRow(once, { ...ROW, title: 'Second', minutes: 10 }, '2026-10-21')
  const lines = twice.split('\n')
  const sep = lines.indexOf(TABLE[1]!)

  expect(lines[sep + 1]).toContain('| Second |')
  expect(lines[sep + 2]).toContain('| Retry button on the scan page |')
  expect(lines.filter(l => l === '## 2026-10-21')).toHaveLength(1)
})

test('a new day goes above the older day', () => {
  const older = addRow(null, ROW, '2026-10-21')
  const newer = addRow(older, { ...ROW, title: 'Next day' }, '2026-10-22')

  expect(newer.indexOf('## 2026-10-22') < newer.indexOf('## 2026-10-21')).toBe(true)
  expect(newer.startsWith(HEAD)).toBe(true)
})

test('pipes and newlines in a title do not break the table', () => {
  expect(escapeCell('a | b\nc')).toBe('a \\| b c')
  const text = addRow(null, { ...ROW, title: 'a | b\nc' }, '2026-10-21')
  const row = text.split('\n').find(l => l.startsWith('| a'))!

  expect(row.split(/(?<!\\)\|/).length).toBe(7)
})

test('same expected and actual difficulty shows once, no branch shows a dash', () => {
  const text = addRow(null, { ...ROW, actual: 'light', branch: null }, '2026-10-21')

  expect(text).toContain('| High | Light | 1h 24m | — |')
})

test('writeDocsLog writes the log under the project', async () => {
  const mem = memoryHost()

  await writeDocsLog(mem.host, '/p', 'docs/task_log.md', ROW, '2026-10-21')
  await writeDocsLog(mem.host, '/p', 'docs/task_log.md', { ...ROW, title: 'Two' }, '2026-10-21')

  expect(mem.files.get('/p/docs/task_log.md')).toContain('| Two |')
  expect(mem.files.get('/p/docs/task_log.md')).toContain('| Retry button on the scan page |')
})

test('a log stays in its project, however its path is written', () => {
  expect(logFileIn('/p/mine', 'docs/task_log.md')).toBe('/p/mine/docs/task_log.md')
  expect(logFileIn('/p/mine/', 'docs/../log.md')).toBe('/p/mine/log.md')
  expect(logFileIn('/p/mine', '/p/mine/docs/log.md')).toBe('/p/mine/docs/log.md')

  expect(logFileIn('/p/mine', '../other/docs/task_log.md')).toBeNull()
  expect(logFileIn('/p/mine', 'docs/../../other/log.md')).toBeNull()
  expect(logFileIn('/p/mine', '/p/other/log.md')).toBeNull()
  expect(logFileIn('/p/mine', '/p/mine-too/log.md')).toBeNull()
  expect(logFileIn('/p/mine', '../../../../../../etc/log.md')).toBeNull()
  expect(logFileIn('/p/mine', '.')).toBeNull()
})

test('a log path that leaves the project writes nothing, anywhere', async () => {
  const mem = memoryHost()

  await expect(writeDocsLog(mem.host, '/p/mine', '../other/task_log.md', ROW, '2026-10-21')).rejects.toThrow('outside')

  expect([...mem.files.keys()]).toEqual([])
})

test('drive-qualified task logs stay inside the Windows project', () => {
  const root = 'D:\\work\\demo'
  expect(logFileIn(root, 'docs\\log.md')).toBe('D:\\work\\demo\\docs\\log.md')
  expect(logFileIn(root, 'D:/work/demo/log.md')).toBe('D:\\work\\demo\\log.md')
  for (const path of ['..\\other\\log.md', 'D:/work/demo-other/log.md', 'C:/work/demo/log.md', 'C:log.md', '//host/share/log.md']) {
    expect(logFileIn(root, path)).toBeNull()
  }
})

test('on POSIX a backslash is part of a name, and case still counts', () => {
  expect(logFileIn('/p/mine', 'docs\\log.md')).toBe('/p/mine/docs\\log.md')
  expect(logFileIn('/p/mine', '/P/Mine/log.md')).toBeNull()
})

// A realm on Windows: a drive or a network share, either slash, any case.
const R = 'D:\\personal_projects\\Personal Workstation'
const M = 'D:\\p\\mine'

const WINDOWS_INSIDE: [string, string, string][] = [
  [R, 'docs/task_log.md', 'D:\\personal_projects\\Personal Workstation\\docs\\task_log.md'],
  [R, 'docs\\task_log.md', 'D:\\personal_projects\\Personal Workstation\\docs\\task_log.md'],
  [M, 'docs\\sub/log.md', 'D:\\p\\mine\\docs\\sub\\log.md'],
  ['D:/p/mine/', 'docs\\log.md', 'D:\\p\\mine\\docs\\log.md'],
  ['D:\\p\\mine\\\\', 'docs/../log.md', 'D:\\p\\mine\\log.md'],
  [M, 'D:\\p\\mine\\docs\\log.md', 'D:\\p\\mine\\docs\\log.md'],
  [M, 'd:/P/Mine/docs/log.md', 'D:\\p\\mine\\docs\\log.md'],
  [M, '\\p\\mine\\docs\\log.md', 'D:\\p\\mine\\docs\\log.md'],
  ['D:\\', 'docs\\log.md', 'D:\\docs\\log.md'],
  ['\\\\srv\\share\\repo', 'docs\\log.md', '\\\\srv\\share\\repo\\docs\\log.md'],
  ['\\\\srv\\share\\repo', '//SRV/share/repo/log.md', '\\\\srv\\share\\repo\\log.md'],
]

for (const [root, path, file] of WINDOWS_INSIDE) {
  test(`a Windows log stays in its realm: ${path} in ${root} is ${file}`, () => {
    expect(logFileIn(root, path)).toBe(file)
  })
}

const WINDOWS_OUTSIDE: [string, string, string][] = [
  [M, '..\\other\\log.md', 'a parent folder'],
  [M, 'docs\\..\\..\\other\\log.md', 'a path that leaves and looks back'],
  [M, 'D:\\p\\other\\log.md', 'another folder on the drive'],
  [M, 'D:\\p\\mine-too\\log.md', 'a sibling that starts with the same name'],
  [M, 'E:\\p\\mine\\log.md', 'another drive'],
  [M, 'D:docs\\log.md', 'a drive-relative path'],
  [M, '\\other\\log.md', 'a root-relative path elsewhere on the drive'],
  [M, '\\\\srv\\share\\log.md', 'a network share'],
  [M, '..\\..\\..\\..\\..\\x.md', 'more parents than the drive has'],
  [M, 'docs\\log.md:stream', 'a colon in a name'],
  [M, 'docs\\.. \\x.md', 'a name ending in a space'],
  [M, 'docs \\log.md', 'a folder name ending in a space'],
  [M, 'docs\\log.md ', 'a file name ending in a space'],
  [M, 'docs.\\x.md', 'a name ending in a dot'],
  [M, 'docs\\log.md.', 'a file name ending in a dot'],
  [M, '\\\\?\\D:\\p\\mine\\x.md', 'a \\\\?\\ prefix'],
  [M, '.', 'the realm itself'],
  [M, 'docs\\..', 'the realm itself, the long way'],
  ['D:\\', '..\\x.md', 'a parent of the drive root'],
]

for (const [root, path, what] of WINDOWS_OUTSIDE) {
  test(`a Windows log path is refused for ${what}: ${path} in ${root}`, () => {
    expect(logFileIn(root, path)).toBeNull()
  })
}

test('writeDocsLog writes the log under a Windows realm', async () => {
  const mem = memoryHost()

  await writeDocsLog(mem.host, 'D:\\p\\mine', 'docs/task_log.md', ROW, '2026-10-21')

  expect([...mem.files.keys()]).toEqual(['D:\\p\\mine\\docs\\task_log.md'])
  expect(mem.files.get('D:\\p\\mine\\docs\\task_log.md')).toContain('| Retry button on the scan page |')
})

test('a Windows log path that leaves the realm writes nothing, anywhere', async () => {
  const mem = memoryHost()

  await expect(writeDocsLog(mem.host, 'D:\\p\\mine', '..\\other\\log.md', ROW, '2026-10-21')).rejects.toThrow('outside')

  expect([...mem.files.keys()]).toEqual([])
})

// More Windows edges: a share at its top, git's forward-slash spelling, and
// device paths, which name no folder a log can be checked against.
const S = '\\\\srv\\share\\repo'

const WINDOWS_EDGES_INSIDE: [string, string, string][] = [
  ['C:/Users/me/repo', 'docs/task_log.md', 'C:\\Users\\me\\repo\\docs\\task_log.md'],
  ['\\\\srv\\share', 'docs\\log.md', '\\\\srv\\share\\docs\\log.md'],
  [S, '\\repo\\docs\\log.md', '\\\\srv\\share\\repo\\docs\\log.md'],
  [S, '\\\\SRV\\Share\\Repo\\docs\\log.md', '\\\\srv\\share\\repo\\docs\\log.md'],
  [S, 'docs\\..\\docs\\log.md', '\\\\srv\\share\\repo\\docs\\log.md'],
]

for (const [root, path, file] of WINDOWS_EDGES_INSIDE) {
  test(`a Windows log keeps the realm's own spelling: ${path} in ${root} is ${file}`, () => {
    expect(logFileIn(root, path)).toBe(file)
  })
}

const WINDOWS_EDGES_OUTSIDE: [string, string, string][] = [
  [M, '\\\\.\\D:\\p\\mine\\x.md', 'a \\\\.\\ prefix'],
  [M, '//./D:/p/mine/x.md', 'a //./ prefix'],
  [M, '//?/D:/p/mine/x.md', 'a //?/ prefix'],
  [S, '\\\\srv\\other\\repo\\log.md', 'another share on the same server'],
  [S, '\\\\elsewhere\\share\\repo\\log.md', 'another server'],
  [S, 'D:\\srv\\share\\repo\\log.md', 'a drive under a share realm'],
  [S, '..\\..\\x.md', 'a parent of the share'],
  [S, '..\\x.md', 'the share itself, above the realm'],
  [S, 'docs\\log.md:stream', 'a colon in a name on a share'],
  [S, 'docs.\\x.md', 'a name ending in a dot on a share'],
  [S, 'docs \\x.md', 'a name ending in a space on a share'],
  ['\\\\?\\D:\\p\\mine', 'docs\\log.md', 'a realm on a \\\\?\\ device path'],
  ['\\\\.\\D:\\p\\mine', 'docs\\log.md', 'a realm on a \\\\.\\ device path'],
  ['\\\\srv', 'docs\\log.md', 'a realm on a server with no share'],
]

for (const [root, path, what] of WINDOWS_EDGES_OUTSIDE) {
  test(`a Windows log path is refused for ${what}: ${path} in ${root}`, () => {
    expect(logFileIn(root, path)).toBeNull()
  })
}

// The POSIX rules as they were before Windows realms, kept here word for word
// so a POSIX realm's log lands exactly where it always did.
const posixBefore = (projectPath: string, logPath: string): string | null => {
  const root = projectPath.replace(/\/+$/, '')
  const parts: string[] = []
  for (const part of (logPath.startsWith('/') ? logPath : `${root}/${logPath}`).split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '' && part !== '.') parts.push(part)
  }
  const file = `/${parts.join('/')}`

  return file.startsWith(`${root}/`) ? file : null
}

const POSIX_ROOTS = ['/p/mine', '/p/mine/', '/p/mine//', '/', '/c/Users/me/repo', '/p/a:b', '/p/a\\b', '/Volumes/My Disk/repo', '//p/mine', '/p/Ünï/日志']
const POSIX_PATHS = [
  'docs/task_log.md',
  'docs\\log.md',
  'docs/../log.md',
  '../other/log.md',
  '/p/mine/docs/log.md',
  '/P/Mine/log.md',
  '/p/mine-too/log.md',
  '.',
  '',
  'a:b.md',
  'D:\\x.md',
  'D:/x.md',
  '\\\\srv\\share\\x.md',
  '//srv/share/x.md',
  'docs/./sub//log.md',
  'docs/日志 ü.md',
  'docs./x.md',
  'docs /x.md',
  '../../../../../../etc/log.md',
]

test('a POSIX realm gets exactly the file it got before Windows realms, for every path', () => {
  const differ = POSIX_ROOTS.flatMap(root =>
    POSIX_PATHS.filter(path => logFileIn(root, path) !== posixBefore(root, path)).map(path => `${path} in ${root}`),
  )

  expect(differ).toEqual([])
})
