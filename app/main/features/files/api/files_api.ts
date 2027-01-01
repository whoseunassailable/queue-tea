import { join } from 'node:path'

import { sessionsRepositoryImpl } from '../../../../../hooks/shared/sessions/data/repositories/sessions_repository_impl'
import { isFresh } from '../../../../../hooks/shared/sessions/domain/services/session_rules'
import type { Reply } from '../../../../shared/engine_api'
import { FILE_LIMITS } from '../../../../shared/files'
import type { FileRead, FileSave, FileSides, FolderRead, PlaceChanges, PlaceView, SearchAsk, SearchFound } from '../../../../shared/files'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { scopeOf } from '../../tasks/api/scope'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import { ChangedMeanwhile, isFile, isThere, makeNew, moveTo, placeIn, readAny, readEntries, realPartsOf, stampOf, writeWhole } from '../data/disk'
import { changesOf } from '../domain/git_changes'
import { partsOf } from '../domain/safe_path'
import { grepArgs, hitsOf } from '../domain/search_hits'

export type FilesDeps = TasksDeps & {
  // To the computer's own trash, so it can come back.
  trash: (path: string) => Promise<void>
  reveal: (path: string) => void
  // In the program the computer uses for it; the reason when it couldn't.
  openOutside: (path: string) => Promise<string>
  // A file or folder that got another name, or null once it is thrown away.
  moved: (place: unknown, from: string, to: string | null) => void
}
type At = { scope: Scope; folder: string; quest: Scope['record']['tasks'][number] | null }

const HITS_PER_FILE = 100
const STAMPS_AT_ONCE = 60
const CHOICES_AT_ONCE = { lists: 60, each: 40 } as const
// Files a program would run if they were opened from here.
const RUNS = /\.(exe|bat|cmd|com|msi|scr|ps1|vbs|js|jse|wsf|lnk|reg|app|command|sh|jar|hta|cpl|dll|pif|vbe|wsh|ws|msc|msp|mst|inf|url|scf|desktop|application|appref-ms|gadget|xll|psm1|settingcontent-ms|library-ms|search-ms|py|pyw|pyz|rb|pl|workflow|scpt|pkg)$/i

export const filesApi = (d: FilesDeps) => {
  const at = async (place: unknown): Promise<At> => {
    const { realm, questId } = (place ?? {}) as { realm?: unknown; questId?: unknown }
    const scope = await scopeOf(d, realm, questId)
    const quest = questId === null || questId === undefined ? null : scope.record.tasks.find(t => t.id === questId)
    if (quest === undefined) throw new Refusal(MESSAGES.fileQuestGone)
    if (!(await d.host.exists(scope.ctx.cwd))) throw new Refusal(MESSAGES.fileFolderGone(scope.ctx.cwd))

    return { scope, folder: scope.ctx.cwd, quest }
  }
  // The one way from a path the window names to one on the disk.
  const pathIn = async (folder: string, path: unknown, isRootFine = false): Promise<{ full: string; parts: string[] }> => {
    const parts = partsOf(path)
    if (parts === null || (parts.length === 0 && !isRootFine)) throw new Refusal(MESSAGES.filePath)
    const full = await placeIn(folder, parts)
    if (full === null) throw new Refusal(MESSAGES.fileOutside)

    return { full, parts }
  }
  const git = (folder: string, ...args: string[]) => d.host.run(['git', '--no-optional-locks', ...args], folder)
  const isRepo = async (folder: string) => (await git(folder, 'rev-parse', '--is-inside-work-tree')).exitCode === 0
  const need = async (folder: string, ...args: string[]): Promise<string> => {
    const ran = await git(folder, ...args)
    if (ran.exitCode !== 0) throw new Error(ran.stderr || `git ${args[0]} failed`)

    return ran.stdout
  }

  const readPlace = (place: unknown): Promise<Reply<PlaceView>> =>
    reply(d.log, MESSAGES.readFolder, async () => {
      const { folder } = await at(place)
      const sessions = await sessionsRepositoryImpl(d.host, d.home).list()
      const working = sessions.some(s => (s.workingPath ?? s.projectPath) === folder && isFresh(s, d.now()) && s.isTurnRunning)
      const branch = await git(folder, 'symbolic-ref', '--short', '-q', 'HEAD')

      return { folder, branch: branch.exitCode === 0 ? branch.stdout.trim() : null, isRepo: await isRepo(folder), working: working ? 'Claude Code' : null }
    })

  const readFolder = (place: unknown, path: unknown): Promise<Reply<FolderRead>> =>
    reply(d.log, MESSAGES.readFolder, async () => {
      const { folder } = await at(place)
      const { full, parts } = await pathIn(folder, path, true)
      if (!(await isThere(full))) throw new Refusal(MESSAGES.fileGone(parts.at(-1) ?? ''))
      // A name the window couldn't ask for again isn't offered to it.
      const all = (await readEntries(full)).filter(entry => partsOf([...parts, entry.name].join('/')) !== null)
      const under = parts.length === 0 ? '' : `${parts.join('/')}/`
      const ran = await git(folder, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory', '--', under === '' ? '.' : under)
      const ignored = new Set(ran.exitCode === 0 ? ran.stdout.split('\0').map(name => name.replace(/\/$/, '')) : [])

      return { entries: all.slice(0, FILE_LIMITS.folderEntries).map(entry => ({ ...entry, isIgnored: ignored.has(`${under}${entry.name}`) })), isCut: all.length > FILE_LIMITS.folderEntries }
    })

  const readFile = (place: unknown, path: unknown): Promise<Reply<FileRead>> =>
    reply(d.log, MESSAGES.readFile, async () => {
      const { folder } = await at(place)
      const { full, parts } = await pathIn(folder, path)
      const read = await readAny(full)
      if (read === null) throw new Refusal(MESSAGES.fileGone(parts.at(-1) ?? ''))

      return read
    })

  // The path a file is really at, with every link and short name followed, or
  // null when there is none inside the folder.
  const realOf = async (place: unknown, path: unknown): Promise<string | null> => {
    try {
      const { folder } = await at(place)

      return await realPartsOf(folder, (await pathIn(folder, path)).full)
    } catch (err) {
      if (!(err instanceof Refusal)) d.log.warn(`following ${String(path)} failed: ${String(err)}`)

      return null
    }
  }

  // Whether open files are still what the editor read: each one's stamp now, or
  // null once it is gone.
  const readStamps = (place: unknown, paths: unknown): Promise<Reply<(string | null)[]>> =>
    reply(d.log, MESSAGES.readFile, async () => {
      if (!Array.isArray(paths) || paths.length > STAMPS_AT_ONCE) throw new Refusal(MESSAGES.badValue)
      const { folder } = await at(place)

      return Promise.all(paths.map(async path => {
        const { full } = await pathIn(folder, path)
        return (await readAny(full))?.stamp ?? null
      }))
    })

  const firstThere = (place: unknown, choices: unknown): Promise<Reply<(string | null)[]>> =>
    reply(d.log, MESSAGES.readFile, async () => {
      const isFine = Array.isArray(choices) && choices.length <= CHOICES_AT_ONCE.lists && choices.every(paths => Array.isArray(paths) && paths.length <= CHOICES_AT_ONCE.each && paths.every(path => typeof path === 'string'))
      if (!isFine) throw new Refusal(MESSAGES.badValue)
      const { folder } = await at(place)

      return Promise.all((choices as string[][]).map(async paths => {
        for (const path of paths) {
          const parts = partsOf(path)
          const full = parts === null || parts.length === 0 ? null : await placeIn(folder, parts)
          if (full !== null && await isFile(full)) return path
        }

        return null
      }))
    })

  // stamp is the file as the editor read it; null says it's a new one. Any
  // other file there by now comes back instead of being written over.
  const saveFile = (place: unknown, path: unknown, text: unknown, stamp: unknown): Promise<Reply<FileSave>> =>
    reply(d.log, MESSAGES.saveFile, async () => {
      if (typeof text !== 'string' || (stamp !== null && typeof stamp !== 'string')) throw new Refusal(MESSAGES.badValue)
      if (Buffer.byteLength(text) > FILE_LIMITS.textBytes) throw new Refusal(MESSAGES.fileTooBig)
      const { folder } = await at(place)
      const { full } = await pathIn(folder, path)
      const changed = (now: FileRead | null): FileSave => {
        // Saved already, by an earlier try whose answer was lost.
        if (now !== null && now.stamp === stampOf(Buffer.from(text, 'utf8'))) return { kind: 'saved', stamp: now.stamp }

        return { kind: 'changed', text: now?.kind === 'text' ? now.text : null, stamp: now?.stamp ?? null, isGone: now === null }
      }
      const now = await readAny(full)
      if ((now?.stamp ?? null) !== stamp) return changed(now)
      try {
        return { kind: 'saved', stamp: await writeWhole(full, text, stamp) }
      } catch (err) {
        if (err instanceof ChangedMeanwhile) return changed(await readAny(full))
        throw err
      }
    })

  const makeFile = (place: unknown, path: unknown, kind: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.makeFile, async () => {
      if (kind !== 'file' && kind !== 'folder') throw new Refusal(MESSAGES.badValue)
      const { folder } = await at(place)
      const { full, parts } = await pathIn(folder, path)
      if (!(await makeNew(full, kind))) throw new Refusal(MESSAGES.fileTaken(parts.at(-1) ?? ''))

      return null
    })

  const moveFile = (place: unknown, from: unknown, to: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.moveFile, async () => {
      const { folder } = await at(place)
      const [old, next] = [await pathIn(folder, from), await pathIn(folder, to)]
      if (!(await isThere(old.full))) throw new Refusal(MESSAGES.fileGone(old.parts.at(-1) ?? ''))
      const isSameName = old.full.toLowerCase() === next.full.toLowerCase()
      if (!isSameName && (await isThere(next.full))) throw new Refusal(MESSAGES.fileTaken(next.parts.at(-1) ?? ''))
      if (!isSameName && `${next.full}/`.replaceAll('\\', '/').startsWith(`${old.full.replaceAll('\\', '/')}/`)) throw new Refusal(MESSAGES.fileIntoItself)
      await moveTo(old.full, next.full)
      d.moved(place, old.parts.join('/'), next.parts.join('/'))

      return null
    })

  const trashFile = (place: unknown, path: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.trashFile, async () => {
      const { folder } = await at(place)
      const { full, parts } = await pathIn(folder, path)
      if (!(await isThere(full))) throw new Refusal(MESSAGES.fileGone(parts.at(-1) ?? ''))
      await d.trash(full)
      d.moved(place, parts.join('/'), null)

      return null
    })

  const showFile = (place: unknown, path: unknown, how: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.showFile, async () => {
      const { folder } = await at(place)
      const { full } = await pathIn(folder, path, true)
      if (how !== 'open') {
        d.reveal(full)

        return null
      }
      if (RUNS.test(full)) throw new Refusal(MESSAGES.fileRuns)
      const problem = await d.openOutside(full)
      if (problem !== '') throw new Error(problem)

      return null
    })

  // Every file git knows or could add, for Open by name.
  const listFiles = (place: unknown): Promise<Reply<{ paths: string[]; isCut: boolean }>> =>
    reply(d.log, MESSAGES.readFolder, async () => {
      const { folder } = await at(place)
      const ran = await git(folder, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate')
      const paths = ran.exitCode === 0 ? ran.stdout.split('\0').filter(path => partsOf(path) !== null && path !== '') : await walk(folder)

      return { paths: paths.slice(0, FILE_LIMITS.names), isCut: paths.length > FILE_LIMITS.names }
    })

  // perFile: fewer lines of each file, so a common word reaches more files.
  const searchFiles = (place: unknown, wanted: unknown, perFile: number = HITS_PER_FILE, most?: number): Promise<Reply<SearchFound>> =>
    reply(d.log, MESSAGES.searchFiles, async () => {
      const ask = askOf(wanted)
      const { folder } = await at(place)
      const [name, ...args] = grepArgs(ask)
      const plain = [name ?? 'grep', '-m', String(perFile), ...args]
      // Outside a repository git grep reads the folder as it is.
      const ran = (await isRepo(folder)) ? await git(folder, ...plain) : await git(folder, ...plain.map(arg => (arg === '--untracked' ? '--no-index' : arg)), '--', '.', ':(exclude,glob)**/node_modules/**')
      if (ran.exitCode > 1) {
        if (ask.isRegex) throw new Refusal(MESSAGES.badPattern)
        throw new Error(ran.stderr)
      }

      return hitsOf(byCharacters(ran.stdout), most)
    })

  // What a quest's changes are counted from: where its branch left its base.
  // A folder without a quest counts from its last commit.
  const baseOf = async ({ folder, quest }: At): Promise<{ name: string; commit: string } | null> => {
    const tries = [
      ...(quest?.baseBranch != null ? [{ name: quest.baseBranch, args: ['merge-base', '--end-of-options', quest.baseBranch, 'HEAD'] }] : []),
      ...(quest?.startCommit != null ? [{ name: quest.startCommit.slice(0, 7), args: ['rev-parse', '--verify', '-q', '--end-of-options', `${quest.startCommit}^{commit}`] }] : []),
      { name: 'HEAD', args: ['rev-parse', '--verify', '-q', 'HEAD'] },
    ]
    for (const { name, args } of tries) {
      const ran = await git(folder, ...args)
      if (ran.exitCode === 0 && ran.stdout.trim() !== '') return { name, commit: ran.stdout.trim() }
    }

    return null
  }

  const readChanges = (place: unknown): Promise<Reply<PlaceChanges>> =>
    reply(d.log, MESSAGES.readChanges, async () => {
      const here = await at(place)
      const { folder } = here
      if (!(await isRepo(folder))) return { branch: null, base: null, files: [] }
      const [base, branch, untracked] = await Promise.all([baseOf(here), git(folder, 'symbolic-ref', '--short', '-q', 'HEAD'), need(folder, 'ls-files', '--others', '--exclude-standard', '-z')])
      const diff = (kind: string) => (base === null ? Promise.resolve('') : need(folder, 'diff', kind, '-z', '-M', '--relative', '--no-ext-diff', '--end-of-options', base.commit, '--'))
      const [numbers, names] = await Promise.all([diff('--numstat'), diff('--name-status')])

      return { branch: branch.exitCode === 0 ? branch.stdout.trim() : null, base: base?.name ?? null, files: changesOf(numbers, names, untracked) }
    })

  // The newest commits here, for a helper that is asked about them.
  const readCommits = (place: unknown, most: number): Promise<Reply<{ hash: string; day: string; subject: string }[]>> =>
    reply(d.log, MESSAGES.readChanges, async () => {
      const { folder } = await at(place)
      const ran = await git(folder, 'log', `-${Math.max(1, Math.min(50, Math.round(most)))}`, '--format=%h%x09%as%x09%s', '--')
      if (ran.exitCode !== 0) return []

      return ran.stdout.split('\n').filter(line => line !== '').map(line => {
        const [hash = '', day = '', ...subject] = line.split('\t')

        return { hash, day, subject: subject.join(' ') }
      })
    })

  // What one commit changed, or a quest since its branch left its base, as
  // text. leaveOut names the files whose lines stay out of it.
  const readDiff = (place: unknown, want: { commit: string | null; path: string | null }, leaveOut: (path: string) => boolean): Promise<Reply<{ files: string[]; left: number; text: string }>> =>
    reply(d.log, MESSAGES.readChanges, async () => {
      const here = await at(place)
      const { folder } = here
      if (!(await isRepo(folder))) return { files: [], left: 0, text: '' }
      const isHash = want.commit !== null && /^[0-9a-f]{4,40}$/i.test(want.commit)
      const found = want.commit === null ? null : isHash ? await git(folder, 'rev-parse', '--verify', '-q', '--end-of-options', `${want.commit}^{commit}`) : null
      if (want.commit !== null && found?.exitCode !== 0) throw new Refusal(MESSAGES.noCommit)
      const from = found?.stdout.trim() ?? (await baseOf(here))?.commit ?? null
      const kind = found === null ? ['diff'] : ['show', '--format=']
      const ask = (...args: string[]) => (from === null ? Promise.resolve('') : need(folder, ...kind, '--relative', '--no-ext-diff', '--no-textconv', '--no-color', '--submodule=short', ...args))
      const named = (await ask('--name-only', '-z', '--end-of-options', from ?? '', '--')).split('\0').map(name => name.trim()).filter(name => name !== '')
      // Git doesn't know a new file yet, so its lines aren't in the text.
      const fresh = found === null ? (await need(folder, 'ls-files', '--others', '--exclude-standard', '-z')).split('\0').filter(name => name !== '') : []
      const fits = (name: string) => want.path === null || name === want.path
      const files = [...new Set([...named, ...fresh])].filter(fits)
      const shown = named.filter(name => fits(name) && !leaveOut(name)).slice(0, DIFF_FILES)
      // A name can be a file before and a folder after: then it means all in it.
      const under = named.filter(name => leaveOut(name) && shown.some(one => name.startsWith(`${one}/`)))
      const text = shown.length === 0 ? '' : await ask('--end-of-options', from ?? '', '--', ...shown.map(name => `:(literal)${name}`), ...under.map(name => `:(exclude,literal)${name}`))

      return { files, left: files.filter(leaveOut).length, text }
    })

  // A changed file before and after, for the side-by-side view.
  const readSides = (place: unknown, path: unknown, from: unknown): Promise<Reply<FileSides>> =>
    reply(d.log, MESSAGES.readChanges, async () => {
      const here = await at(place)
      const { full, parts } = await pathIn(here.folder, path)
      const old = from === null || from === undefined ? parts : partsOf(from)
      if (old === null) throw new Refusal(MESSAGES.filePath)
      const base = await baseOf(here)
      const shown = base === null ? null : await git(here.folder, 'show', '--no-textconv', '--end-of-options', `${base.commit}:./${old.join('/')}`)
      const before = shown?.exitCode === 0 ? shown.stdout : null
      const now = await readAny(full)
      const isBinary = before?.includes('\0') === true || (now !== null && now.kind !== 'text')

      return isBinary ? { before: null, after: null, isBinary } : { before, after: now?.kind === 'text' ? now.text : null, isBinary }
    })

  // Where a file is on the disk, for what runs it there: the same checks as
  // for reading it.
  const locate = async (place: unknown, path: unknown): Promise<{ folder: string; full: string; realmFolder: string }> => {
    const { folder, scope } = await at(place)
    const { full, parts } = await pathIn(folder, path)
    if (!(await isFile(full))) throw new Refusal(MESSAGES.fileGone(parts.at(-1) ?? ''))

    return { folder, full, realmFolder: scope.ctx.projectPath }
  }

  return { locate, readPlace, readFolder, readFile, realOf, readStamps, firstThere, saveFile, makeFile, moveFile, trashFile, showFile, listFiles, searchFiles, readChanges, readCommits, readDiff, readSides }
}

const DIFF_FILES = 80

// Git counts a column in bytes and the editor in characters, which differ
// after an accented letter.
const byCharacters = (output: string): string =>
  output.split('\n').map(line => {
    const [path, number, column, ...rest] = line.split('\0')
    const text = rest.join('\0')
    if (rest.length === 0 || !/^\d+$/.test(column ?? '') || !/[^\x00-\x7f]/.test(text)) return line

    return [path, number, Buffer.from(text, 'utf8').subarray(0, Number(column) - 1).toString('utf8').length + 1, text].join('\0')
  }).join('\n')

const askOf = (value: unknown): SearchAsk => {
  const v = (value ?? {}) as Record<keyof SearchAsk, unknown>
  if (typeof v.text !== 'string' || v.text === '' || v.text.length > FILE_LIMITS.searchChars || /[\0\r\n]/.test(v.text)) throw new Refusal(MESSAGES.searchText)

  return { text: v.text, isRegex: v.isRegex === true, isCaseSensitive: v.isCaseSensitive === true, isWholeWord: v.isWholeWord === true }
}

// A folder that isn't a repository, read by hand and only so far.
const walk = async (folder: string): Promise<string[]> => {
  const found: string[] = []
  const waiting: string[][] = [[]]
  while (waiting.length > 0 && found.length <= FILE_LIMITS.names) {
    const parts = waiting.shift() ?? []
    for (const entry of await readEntries(join(folder, ...parts)).catch(() => [])) {
      const path = [...parts, entry.name]
      if (partsOf(path.join('/')) === null) continue
      if (entry.kind === 'file') found.push(path.join('/'))
      else if (entry.name !== 'node_modules' && path.length < 12) waiting.push(path)
    }
  }

  return found
}

export type FilesApi = ReturnType<typeof filesApi>
