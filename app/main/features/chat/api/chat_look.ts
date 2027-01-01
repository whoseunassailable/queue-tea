import type { Note } from '../../../../shared/notes'
import type { Reply } from '../../../../shared/engine_api'
import { FILE_LIMITS } from '../../../../shared/files'
import type { SearchHit } from '../../../../shared/files'
import { dayKey } from '../../../../../hooks/shared/time/domain/services/time'
import type { Logger } from '../../../core/logger'
import type { FilesApi } from '../../files/api/files_api'
import { readQuestFacts } from '../../tasks/api/detail_api'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import type { ChatStore } from '../data/chat_store'
import { PERSONAS } from '../domain/chat_helpers'
import { CHAT_TEXT as T } from '../domain/chat_text'
import type { Look } from '../domain/chat_tools'
import { holdsSecrets } from '../domain/file_names'
import { isNamed, searchAnswer, wordsOf } from '../domain/search_answer'

export type LookDeps = TasksDeps & {
  log: Logger
  store: ChatStore
  files: Pick<FilesApi, 'readFile' | 'realOf' | 'searchFiles' | 'readChanges' | 'listFiles' | 'readCommits' | 'readDiff'>
  notes: (realm: string) => Promise<Reply<Pick<Note, 'title' | 'body' | 'isArchived'>[]>>
}

export const LOOK_LIMITS = { fileChars: 24_000, diffChars: 24_000, perFile: 12, hits: 3_000, commits: 25, entries: 200, notes: 4, noteChars: 6_000, talks: 20, readmeChars: 1_500, top: 40 } as const
const SECRET = 'This file can hold passwords or keys, so Queue-tea does not read it.'
const files = (n: number): string => `${n} ${n === 1 ? 'file' : 'files'}`

// What a mind in the chat can see: the project's own files and history, through
// the same calls the editor uses, so nothing outside the folder; the notes of
// this realm; its quests; and the older talk. It changes nothing.
export const chatLook = (d: LookDeps, titleOf: (scope: Scope, id: string) => string, whyNot: (scope: Scope, id: string) => string | null) => {
  // One folder's own files and folders, each folder with how much is in it.
  const entriesOf = (paths: readonly string[], folder: string): { files: string[]; folders: [string, number][] } => {
    const at = folder === '' ? '' : `${folder}/`
    const inside = paths.filter(path => path.startsWith(at)).map(path => path.slice(at.length))
    const folders = new Map<string, number>()
    for (const path of inside) if (path.includes('/')) folders.set(path.slice(0, path.indexOf('/')), (folders.get(path.slice(0, path.indexOf('/'))) ?? 0) + 1)

    return { files: inside.filter(path => !path.includes('/')), folders: [...folders] }
  }

  // By where it leads: a link or a short name can stand for another file, or
  // for one outside the folder.
  const isOpen = async (scope: Scope, path: string): Promise<boolean> => {
    if (holdsSecrets(path)) return false
    const real = await d.files.realOf({ realm: scope.key, questId: null }, path)

    return real !== null && !holdsSecrets(real)
  }
  const open = async <T,>(scope: Scope, all: readonly T[], pathOf: (one: T) => string): Promise<T[]> => {
    const paths = [...new Set(all.map(pathOf))]
    const isFine = await Promise.all(paths.map(path => isOpen(scope, path)))
    const fine = new Set(paths.filter((_, i) => isFine[i]))

    return all.filter(one => fine.has(pathOf(one)))
  }

  const readFolder = async (scope: Scope, folder: string): Promise<string> => {
    if (folder !== '' && (await d.files.realOf({ realm: scope.key, questId: null }, folder)) === null) return 'There is no such folder.'
    const listed = await d.files.listFiles({ realm: scope.key, questId: null })
    if (!listed.ok) return listed.error.message
    const found = entriesOf(listed.data.paths, folder)
    if (found.files.length + found.folders.length === 0) return folder === '' ? 'The folder is empty.' : 'There is no such folder.'
    const at = folder === '' ? '' : `${folder}/`
    const lines = [
      ...found.files.filter(name => !holdsSecrets(name)).map(name => `${at}${name}`),
      ...found.folders.map(([name, n]) => `${at}${name}/ (${files(n)})`),
      ...found.files.filter(holdsSecrets).map(name => `${at}${name} (holds keys: not read)`),
    ]

    return lines.length > LOOK_LIMITS.entries ? `${lines.slice(0, LOOK_LIMITS.entries).join('\n')}\n(and ${lines.length - LOOK_LIMITS.entries} more)` : lines.join('\n')
  }

  const readFile = async (scope: Scope, path: string, from: number): Promise<string> => {
    const place = { realm: scope.key, questId: null }
    if ([path, (await d.files.realOf(place, path)) ?? ''].some(holdsSecrets)) return SECRET
    const read = await d.files.readFile(place, path)
    if (!read.ok) return read.error.message
    if (read.data.kind !== 'text') return 'This is not a text file.'
    const lines = read.data.text.split('\n')
    const text = from === 1 ? read.data.text : lines.slice(from - 1).join('\n')
    if (from > lines.length) return `The file has only ${lines.length} lines.`
    const shown = text.slice(0, LOOK_LIMITS.fileChars)
    const next = from + shown.split('\n').length - 1

    return `${from === 1 ? '' : `(From line ${from})\n`}${shown}${shown.length < text.length ? `\n(The file goes on: ${lines.length} lines in all. Read on with from_line ${next}.)` : ''}`
  }

  const readDiff = async (scope: Scope, want: Extract<Look, { kind: 'diff' }>): Promise<string> => {
    if (want.path !== null && holdsSecrets(want.path)) return SECRET
    const read = await d.files.readDiff({ realm: scope.key, questId: want.questId }, { commit: want.commit, path: want.path }, holdsSecrets)
    if (!read.ok) return read.error.message
    const { files: names, left, text } = read.data
    if (names.length === 0) return 'Nothing changed there.'
    const head = `${files(names.length)}: ${names.slice(0, 60).join(', ')}${left === 0 ? '' : `\n(${files(left)} can hold keys, so their lines are left out.)`}`

    return `${head}\n\n${text.slice(0, LOOK_LIMITS.diffChars)}${text.length > LOOK_LIMITS.diffChars ? '\n(There is more. Ask for one file with path.)' : ''}`
  }

  const readNotes = async (scope: Scope, words: string): Promise<string> => {
    const read = await d.notes(scope.key)
    if (!read.ok) return read.error.message
    const all = read.data.filter(note => !note.isArchived)
    if (all.length === 0) return 'There are no notes in this realm.'
    if (words === '') return all.slice(0, LOOK_LIMITS.entries).map(note => note.title).join('\n')
    const wanted = words.toLowerCase().split(/\s+/)
    const has = (text: string) => wanted.every(word => text.toLowerCase().includes(word))
    const found = [...all.filter(note => has(note.title)), ...all.filter(note => !has(note.title) && has(`${note.title}\n${note.body}`))]
    if (found.length === 0) return 'No note holds these words.'
    const shown = found.slice(0, LOOK_LIMITS.notes).map(note => `# ${note.title}\n${note.body.slice(0, LOOK_LIMITS.noteChars)}${note.body.length > LOOK_LIMITS.noteChars ? '\n(The note goes on.)' : ''}`)

    return [...shown, ...(found.length > shown.length ? [`Also: ${found.slice(shown.length, shown.length + 20).map(note => note.title).join('; ')}`] : [])].join('\n\n')
  }

  const searchTalk = async (scope: Scope, words: string): Promise<string> => {
    const { messages } = await d.store.read(scope.key)
    const found = messages.filter(message => message.text.toLowerCase().includes(words.toLowerCase())).slice(-LOOK_LIMITS.talks)

    return found.length === 0 ? 'Nothing found.' : found.map(({ from, at, text }) => `${from === 'you' ? 'The person' : PERSONAS[from].name}, ${dayKey(at, d.offsetMinutes())}: ${text.slice(0, 600)}`).join('\n')
  }

  // The words as they stand, or each of them where they don't stand together.
  const search = async (scope: Scope, text: string): Promise<string> => {
    const place = { realm: scope.key, questId: null }
    const find = async (words: string) => d.files.searchFiles(place, { text: words, isRegex: false, isCaseSensitive: false, isWholeWord: false }, LOOK_LIMITS.perFile, LOOK_LIMITS.hits)
    const first = await find(text)
    if (!first.ok) return first.error.message
    const words = wordsOf(text)
    const hits: SearchHit[] = [...first.data.hits]
    const isSplit = hits.length === 0 && words.length > 1
    if (isSplit) for (const word of words) {
      const more = await find(word)
      if (more.ok) hits.push(...more.data.hits)
    }
    const listed = await d.files.listFiles(place)
    const answer = searchAnswer(isSplit ? words : [text], await open(scope, hits, hit => hit.path), listed.ok ? await open(scope, listed.data.paths.filter(path => isNamed(path, words)), path => path) : [])

    return answer === null ? 'Nothing found. Try one word of it, or a name it could have in the code.' : isSplit ? `No line holds all of this, so each word was looked for.\n${answer}` : answer
  }

  const look = async (scope: Scope, want: Look): Promise<string> => {
    const place = { realm: scope.key, questId: null }
    switch (want.kind) {
      case 'folder': return readFolder(scope, want.path)
      case 'file': return readFile(scope, want.path, want.from)
      case 'diff': return readDiff(scope, want)
      case 'notes': return readNotes(scope, want.text)
      case 'talk': return searchTalk(scope, want.text)
      case 'commits': {
        const read = await d.files.readCommits(place, LOOK_LIMITS.commits)
        if (!read.ok) return read.error.message

        return read.data.length === 0 ? 'There are no commits yet.' : read.data.map(({ hash, day, subject }) => `${hash} ${day} ${subject}`).join('\n')
      }
      case 'search': {
        return search(scope, want.text.slice(0, FILE_LIMITS.searchChars))
      }
      case 'changes': case 'quest': {
        const task = scope.record.tasks.find(one => one.id === want.questId)
        if (task === undefined) return 'That quest is gone.'
        if (want.kind === 'changes') {
          const changes = await d.files.readChanges({ realm: scope.key, questId: task.id })
          if (!changes.ok) return changes.error.message

          return changes.data.files.length === 0 ? 'Nothing has changed yet.' : changes.data.files.map(file => `${file.kind} ${file.path}${file.added === null ? '' : ` +${file.added} -${file.removed}`}`).join('\n')
        }
        const facts = await readQuestFacts(d, scope.key, task.id)
        const recipe = facts.ok ? facts.data.recipe : null

        return JSON.stringify({
          title: task.title, state: task.state, priority: task.priority, description: task.description, criteria: task.criteria, branch: task.branch,
          waits: whyNot(scope, task.id), checks: recipe?.checks ?? [], next: task.checkpoint?.nextAction ?? null, blockers: task.checkpoint?.blockers ?? [], helpers: task.helpers.on,
        })
      }
    }
  }

  const doingOf = (scope: Scope, want: Look): string => {
    switch (want.kind) {
      case 'file': return T.readingFile(want.path)
      case 'folder': return T.readingFile(want.path === '' ? T.theFolder : want.path)
      case 'search': case 'notes': case 'talk': return want.text === '' ? T.readingNotes : T.searching(want.text)
      case 'commits': return T.readingHistory
      case 'diff': return want.questId === null ? T.readingHistory : T.lookingAt(titleOf(scope, want.questId))
      case 'changes': case 'quest': return T.lookingAt(titleOf(scope, want.questId))
    }
  }

  // What the project is, in a few lines, before anything is read.
  const firstSight = async (scope: Scope): Promise<{ layout: string; readme: string }> => {
    const listed = await d.files.listFiles({ realm: scope.key, questId: null })
    if (!listed.ok) return { layout: '', readme: '' }
    const top = entriesOf(listed.data.paths, '')
    const readme = top.files.find(name => /^readme(\.(md|txt))?$/i.test(name))
    const read = readme === undefined || !(await isOpen(scope, readme)) ? null : await d.files.readFile({ realm: scope.key, questId: null }, readme)

    return {
      layout: [...top.folders.map(([name, n]) => `${name}/ (${n})`), ...top.files.filter(name => !holdsSecrets(name))].slice(0, LOOK_LIMITS.top).join(', '),
      readme: read?.ok === true && read.data.kind === 'text' ? read.data.text.slice(0, LOOK_LIMITS.readmeChars).trim() : '',
    }
  }

  return { look, doingOf, firstSight }
}
