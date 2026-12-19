import type { On } from 'claude-code'
import type { Ports, View } from '../hooks/core/ports/ports'
import { unixFiles } from '../hooks/core/host/host'
import type { Host } from '../hooks/core/host/host'
import type { Ctx } from '../hooks/core/env/env'
import type { Task } from '../types'

let next = 0

// A task with every field filled; `over` sets what a test cares about.
export const makeTask = (over: Partial<Task> = {}): Task => {
  next += 1

  return {
    id: `t-${String(next).padStart(8, '0')}`,
    title: `Task ${next}`,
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
    created: `2026-10-21T09:${String(next % 60).padStart(2, '0')}:00+02:00`,
    started: null,
    finished: null,
    minutesByDay: {},
    effort: {
      understandingMessages: 0,
      improvingMessages: 0,
      filesRead: 0,
      filesChanged: 0,
      linesAdded: 0,
      linesRemoved: 0,
      filesTouched: 0,
    },
    files: { read: [], changed: [] },
    parentIds: [],
    description: null,
    criteria: [],
    review: null,
    helpers: { on: [], ran: [], reminded: false },
    codexSince: null,
  worktreePath: null,
    ...over,
  }
}

export type Run = { stdout?: string; exitCode?: number }

// A host held in memory: files in a map, `mv` as a rename and `rm` as a delete
// in that map, plain `mkdir` and `rmdir` as folders in a set, every other argv
// answered from `git` by `argv.join(' ')`; an argv it lacks exits 1. Sleeps end
// at once. Each write and move counts as one tick of `modifiedAt`.
export const memoryHost = (
  options: { files?: Record<string, string>; git?: Record<string, Run> } = {},
) => {
  const files = new Map(Object.entries(options.files ?? {}))
  const dirs = new Set<string>()
  const runs: string[][] = []
  const writes: string[] = []
  const git = { ...(options.git ?? {}) }
  const changed = new Map<string, number>()
  let tick = 0
  const stamp = (path: string) => changed.set(path, (tick += 1))
  const result = (exitCode: number, stdout = '') => ({ exitCode, stdout, stderr: '' })

  const host: Host = {
    exists: async path => files.has(path) || dirs.has(path),
    read: async path => {
      const text = files.get(path)
      if (text === undefined) throw new Error(`ENOENT: ${path}`)

      return text
    },
    write: async (path, text) => {
      files.set(path, text)
      stamp(path)
      writes.push(path)
    },
    run: async argv => {
      runs.push([...argv])
      if (argv[0] === 'mv') {
        const from = argv[2]
        const to = argv[3]
        const text = from === undefined ? undefined : files.get(from)
        if (from === undefined || to === undefined || text === undefined) return result(1)
        files.delete(from)
        files.set(to, text)
        stamp(to)

        return result(0)
      }
      if (argv[0] === 'rm') {
        files.delete(argv[2] ?? '')

        return result(0)
      }
      if (argv.length === 2 && (argv[0] === 'mkdir' || argv[0] === 'rmdir')) {
        const dir = argv[1]!
        const isThere = dirs.has(dir) || files.has(dir)
        if (argv[0] === 'mkdir' ? isThere : !dirs.has(dir)) return result(1)
        if (argv[0] === 'mkdir') dirs.add(dir)
        else dirs.delete(dir)

        return result(0)
      }
      const run = git[argv.join(' ')]

      return run === undefined ? result(1) : result(run.exitCode ?? 0, run.stdout ?? '')
    },
    list: async dir =>
      [...files.keys()]
        .filter(path => path.startsWith(`${dir}/`))
        .map(path => path.slice(dir.length + 1))
        .filter(name => !name.includes('/')),
    sleep: async () => {},
    // Through `host.run` when called, so a test that swaps `run` swaps these.
    ...unixFiles((argv, cwd) => host.run(argv, cwd)),
    modifiedAt: async path => (files.has(path) ? (changed.get(path) ?? 0) : null),
    open: async url => host.run(['open', url]),
  }

  return { files, dirs, runs, writes, git, host }
}

// What Claude Code's $.fs.read and $.fs.write take at once, in bytes. A read
// past it is refused unless it asks for a range; a write past it is refused.
export const ENGINE_FILE_CAP = 4_194_304

const toBase64 = (bytes: Uint8Array): string => {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))

  return btoa(text)
}

// Windows resolves rooted fixture paths like /h against the current drive.
// Map filesystem events back to the same keys the in-memory commands use.
const fixturePath = (path: string) => path.replace(/^[A-Za-z]:[\\/]/, '/').replaceAll('\\', '/')

// Answers the plugin's $.fs and $.process.run from a memory host, for tests
// that raise events, the way Claude Code answers them, its file cap included.
// `refused` lists files the engine won't open, as when the disk refuses them.
export const answerHost = (on: On, mem: ReturnType<typeof memoryHost>, options: { refused?: string[] } = {}) => {
  const refuse = (event: string, path: string, why: string) => new Error(`queue-tea: $.fs.${event}: ${path} refused: ${why}`)
  // A folder exists while it holds a file.
  on('fs.exists', async (_, e) => {
    const path = fixturePath(e.path)
    return { value: (await mem.host.exists(path)) || [...mem.files.keys()].some(key => key.startsWith(path + '/')) }
  })
  on('fs.list', async (_, e) => ({
    value: (await mem.host.list(fixturePath(e.path))).map(name => ({ name, kind: 'file' as const, size: 0, mtimeMs: 0, isLink: false })),
  }))
  on('fs.read', async (_, e) => {
    const path = fixturePath(e.path)
    if (options.refused?.includes(path)) throw refuse('read', e.path, 'permission denied')
    const read = e as typeof e & { as?: 'text' | 'bytes'; offset?: number; length?: number }
    const bytes = new TextEncoder().encode(await mem.host.read(path))
    if (read.offset === undefined && read.length === undefined) {
      if (bytes.length > ENGINE_FILE_CAP) throw refuse('read', e.path, `the file is over the ${ENGINE_FILE_CAP}-byte limit`)

      return { value: read.as === 'bytes' ? { base64: toBase64(bytes) } : new TextDecoder().decode(bytes) } as never
    }
    const offset = read.offset ?? 0
    if (read.length === undefined && bytes.length - offset > ENGINE_FILE_CAP) {
      throw refuse('read', e.path, `what follows offset ${offset} is over the ${ENGINE_FILE_CAP}-byte limit; pass length`)
    }
    const part = bytes.subarray(offset, offset + Math.min(read.length ?? Infinity, ENGINE_FILE_CAP))

    return { value: read.as === 'bytes' ? { base64: toBase64(part) } : new TextDecoder().decode(part) } as never
  })
  on('session.id', () => ({ value: 's-test' }))
  on('fs.write', async (_, e) => {
    const bytes = new TextEncoder().encode(e.text).length
    if (bytes > ENGINE_FILE_CAP) throw refuse('write', e.path, `${bytes} bytes is over the ${ENGINE_FILE_CAP}-byte limit`)

    return { value: await mem.host.write(fixturePath(e.path), e.text) }
  })
  on('fs.stat', async (_, e) => {
    const path = fixturePath(e.path)
    const mtimeMs = await mem.host.modifiedAt(path)
    if (mtimeMs === null) throw new Error(`ENOENT: ${e.path}`)
    const text = mem.files.get(path)

    return { value: { kind: 'file' as const, size: text === undefined ? 0 : new TextEncoder().encode(text).length, mtimeMs, isLink: false } as never }
  })
  on('process.run', async (_, e) => ({
    value: { ...(await mem.host.run([...e.argv])), isStdoutTruncated: false, isStderrTruncated: false },
  }))
}

// Ports held in memory for the flow: the view as a plain object, and what the
// flow cleared, submitted and toasted. `settle` runs the work it left for later.
export const fakePorts = (
  mem: ReturnType<typeof memoryHost>,
  options: { reply?: string; view?: Partial<View> } = {},
) => {
  const view: View = {
    record: null,
    load: 'ready',
    loadError: null,
    hold: null,
    band: { kind: 'none' },
    bandQueue: [],
    isAskingDone: false,
    isChoosingNext: false,
    openRow: null,
    isChecking: false,
    allowance: null,
    notice: null,
    spin: 0,
    canContinue: false,
    mismatch: null,
    checked: null,
    busy: null,
    warning: null,
    blocking: null,
    budget: null,
    drift: [],
    lines: null,
    others: [],
    menuView: 'menu',
    isMenuOpen: false,
    isCupStill: false,
    parenting: null,
    openParents: [],
    ...options.view,
  }
  const done = { promptText: '', clears: 0, asUser: [] as boolean[], submits: [] as string[], toasts: [] as string[], logs: [] as string[], statuses: [] as (string | undefined)[] }
  const later: (() => Promise<void>)[] = []
  let id = 0
  const usage = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }
  const answer = (text: string | undefined) =>
    (text === undefined
      ? { isAnswered: false, reason: 'api-error', status: 500, error: 'api_error', usage }
      : { isAnswered: true, text, usage }) as never

  const ports: Ports = {
    host: mem.host,
    ask: {
      fork: async () => answer(options.reply),
      complete: async () => answer(options.reply),
      sleep: () => new Promise<void>(() => {}),
      log: text => done.logs.push(text),
    },
    clear: async () => {
      done.clears += 1
    },
    submit: async (text, asUser) => {
      done.submits.push(text)
      done.asUser.push(asUser === true)
    },
    toast: text => done.toasts.push(text),
    status: text => done.statuses.push(text),
    now: async () => Date.parse('2026-10-21T07:12:00Z'),
    later: work => later.push(work),
    newId: () => `t-${String((id += 1)).padStart(8, '0')}`,
    get: async key => view[key],
    set: async (key, value) => {
      view[key] = value
    },
    log: text => done.logs.push(text),
    ui: { open: async () => ({ isPlaced: true }), close: async () => {} },
    prompt: { read: async () => ({ text: done.promptText }), fill: async () => ({ isFilled: true }), send: async () => ({}) },
    session: { id: async () => 's-1', usage: async () => ({ context: { tokens: 0 }, rateLimits: [] }) as never, append: async () => {} },
  }
  const settle = async () => {
    while (later.length > 0) await later.shift()!()
  }

  return { ports, view, done, settle }
}

export const CTX: Ctx = {
  cwd: '/p',
  home: '/h',
  projectPath: '/p',
  projectName: 'p',
  file: '/h/.queue-tea/projects/p-000000.json',
  offsetMinutes: 120,
  options: { idleGapMinutes: 15, freshAtTokens: 100000, handoffAtPercent: 90, checkTimeoutSeconds: 10 },
}
