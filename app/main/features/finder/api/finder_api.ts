import type { Host } from '../../../../../hooks/core/host/host'
import type { Task } from '../../../../../types'
import type { Logger } from '../../../core/logger'
import { walkFiles } from '../../files/data/disk'
import { partsOf } from '../../files/domain/safe_path'
import { filesIn, textIn } from '../data/folder_reader'
import { commitPart, eventPart, fileParts, isData, isWorthReading, notePartsOf, questPart, talkPart, weightOf } from '../domain/parts'
import { searchIndex } from '../domain/search_index'
import type { FindOptions, Found, Part, SearchIndex } from '../domain/search_index'

export type FinderNote = { id: string; title: string; body: string; tags: string[]; folder: string; isArchived: boolean }
export type FinderRealm = { key: string; folder: string; tasks: readonly Task[] }
export type FinderDeps = {
  host: Pick<Host, 'run'>
  log: Logger
  notes: (key: string) => Promise<FinderNote[]>
  events: (key: string) => Promise<{ id: string; title: string; day: string; place: string | null; notes: string | null }[]>
  talk: (key: string) => Promise<{ id: string; who: string; day: string; text: string }[]>
}

export const FINDER = { files: 20_000, commits: 2_000, said: 12, realms: 3, sliceMs: 12, readAtOnce: 32 } as const
// What one realm's files may take, since all of it stays in memory: about 30
// times as much as they are on the disk, at worst.
export const FINDER_ROOM = { bytes: 24_000_000, dataBytes: 60_000 }

type Commit = { hash: string; day: string; subject: string; files: string[] }
type Kept = { index: SearchIndex; reading: Promise<void> | null; head: string | null; commits: Commit[]; said: Map<string, string[]> }

const commitsIn = (output: string): Commit[] =>
  output.split('\x1e').slice(1).map(entry => {
    const [head = '', ...names] = entry.split('\n')
    const [hash = '', day = '', subject = ''] = head.split('\x1f')

    return { hash, day, subject, files: names.filter(name => name !== '') }
  })

// Finding anything in a realm: its quests, notes, calendar, files, commits and
// talk, in one ranked list. What it read stays in memory, and each question
// reads only what changed since.
export const finderApi = (d: FinderDeps, room: typeof FINDER_ROOM = FINDER_ROOM) => {
  const realms = new Map<string, Kept>()

  const keptOf = (key: string, folder: string): Kept => {
    const name = `${key} ${folder}`
    const kept = realms.get(name) ?? { index: searchIndex(), reading: null, head: null, commits: [], said: new Map() }
    // The one asked last goes to the end; the one not asked for longest leaves.
    realms.delete(name)
    realms.set(name, kept)
    for (const old of [...realms.keys()].slice(0, -FINDER.realms)) realms.delete(old)

    return kept
  }

  // Lets the window and the terminals have their turn while much is read.
  const pacer = () => {
    let from = performance.now()

    return async () => {
      if (performance.now() - from < FINDER.sliceMs) return
      await new Promise(next => { setImmediate(next) })
      from = performance.now()
    }
  }

  const putAll = async <T,>(index: SearchIndex, prefix: string, all: readonly T[], idOf: (one: T) => string, partsFor: (one: T) => Part[], stampOf: (one: T) => string = one => JSON.stringify(partsFor(one))): Promise<void> => {
    const breathe = pacer()
    const names = new Set<string>()
    for (const one of all) {
      const name = `${prefix}${idOf(one)}`
      names.add(name)
      const stamp = stampOf(one)
      if (!index.has(name, stamp)) index.put(name, stamp, partsFor(one))
      await breathe()
    }
    index.keepOnly(prefix, names)
  }

  const git = (folder: string, ...args: string[]) => d.host.run(['git', '--no-optional-locks', ...args], folder)

  const readCommits = async (kept: Kept, folder: string): Promise<void> => {
    const head = await git(folder, 'rev-parse', '-q', '--verify', 'HEAD')
    const now = head.exitCode === 0 ? head.stdout.trim() : null
    if (now === kept.head) return
    kept.commits = now === null ? [] : commitsIn((await git(folder, 'log', '--no-merges', `-${FINDER.commits}`, '--format=%x1e%h%x1f%as%x1f%s', '--name-only', '--relative')).stdout)
    kept.said = new Map()
    for (const { subject, files } of kept.commits) for (const path of files.slice(0, 40)) {
      const said = kept.said.get(path)
      if (said === undefined) kept.said.set(path, [subject])
      else if (said.length < FINDER.said) said.push(subject)
    }
    await putAll(kept.index, 'commit ', kept.commits, one => one.hash, one => [commitPart(one)], one => one.hash)
    kept.head = now
  }

  const readFiles = async (kept: Kept, folder: string): Promise<void> => {
    const listed = await git(folder, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate')
    // Without git there is no telling what is the project's own.
    const paths = listed.exitCode === 0 ? listed.stdout.split('\0').filter(path => path !== '' && partsOf(path) !== null) : await walkFiles(folder)
    const worth = (await filesIn(folder, paths.slice(0, FINDER.files))).filter(({ path, bytes }) => isWorthReading(path, bytes) && !(isData(path) && bytes > room.dataBytes))
    // Code and docs come first where there is no room for all.
    let left = room.bytes
    const seen = worth.map(one => ({ ...one, weight: weightOf(one.path) })).sort((a, b) => b.weight - a.weight).filter(({ bytes }) => {
      left -= bytes

      return left >= 0
    })
    if (seen.length < worth.length) d.log.debug(`finder: no room for ${worth.length - seen.length} files of ${folder}`)
    const hintOf = (path: string) => (kept.said.get(path) ?? []).join('\n')
    const stamped = seen.map(one => ({ ...one, name: `file ${one.path}`, stamp: `${one.stamp}:${hintOf(one.path).length}` }))
    const changed = stamped.filter(one => !kept.index.has(one.name, one.stamp))
    const breathe = pacer()
    for (let i = 0; i < changed.length; i += FINDER.readAtOnce) {
      const group = changed.slice(i, i + FINDER.readAtOnce)
      const texts = await Promise.all(group.map(one => textIn(folder, one.path)))
      for (const [at, one] of group.entries()) {
        const text = texts[at] ?? null
        kept.index.put(one.name, one.stamp, text === null ? [] : fileParts(one.path, text, hintOf(one.path)))
        await breathe()
      }
    }
    kept.index.keepOnly('file ', new Set(stamped.map(one => one.name)))
  }

  const refresh = async (kept: Kept, { key, folder, tasks }: FinderRealm): Promise<void> => {
    const from = performance.now()
    // One that can't be read leaves the others to be found.
    const safely = (name: string, work: () => Promise<void>) => work().catch(err => d.log.error(`${name} couldn't be read for finding`, err))
    await Promise.all([
      safely('quests', () => putAll(kept.index, 'quest ', tasks.filter(task => task.state !== 'removed'), task => task.id, task => [questPart(task)])),
      safely('notes', async () => putAll(kept.index, 'note ', (await d.notes(key)).filter(note => !note.isArchived), note => note.id, notePartsOf)),
      safely('events', async () => putAll(kept.index, 'event ', await d.events(key), event => event.id, event => [eventPart(event)])),
      safely('the talk', async () => putAll(kept.index, 'talk ', await d.talk(key), one => one.id, one => [talkPart(one)], one => String(one.text.length))),
      safely('files', async () => {
        await safely('commits', () => readCommits(kept, folder))
        await readFiles(kept, folder)
      }),
    ])
    d.log.debug(`finder: ${kept.index.size()} parts of ${key} in ${Math.round(performance.now() - from)} ms`)
  }

  // Two that ask at once share one reading.
  const ready = async (realm: FinderRealm): Promise<Kept> => {
    const kept = keptOf(realm.key, realm.folder)
    kept.reading ??= refresh(kept, realm).finally(() => { kept.reading = null })
    await kept.reading

    return kept
  }

  const find = async (realm: FinderRealm, question: string, options: FindOptions = {}): Promise<Found[]> => (await ready(realm)).index.find(question, options)

  // Read ahead, so the first question doesn't wait for it.
  const warm = async (realm: FinderRealm): Promise<void> => void (await ready(realm))

  return { find, warm }
}

export type FinderApi = ReturnType<typeof finderApi>
