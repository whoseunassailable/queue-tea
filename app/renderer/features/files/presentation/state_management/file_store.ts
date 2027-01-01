import type { EngineApi } from '../../../../../shared/engine_api'
import type { FileRead, Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { notebookRuns } from './notebook_runs'

// One open file. text is what the editor holds and saved what the disk was
// last known to hold; theirs is a newer file on the disk that waits for a
// choice, with null for its text when it is gone or is no text any more.
export type Doc = {
  path: string
  status: 'loading' | 'failed' | 'ready'
  message: string | null
  read: FileRead | null
  text: string
  saved: string
  stamp: string | null
  isSaving: boolean
  problem: string | null
  theirs: { text: string | null; stamp: string | null; isGone: boolean } | null
  // Goes up when the text is replaced from the disk, so the editor takes it.
  rev: number
  // Stays the same when the file is renamed, and is another when it is closed
  // and opened again, so an answer that comes late finds the file it is about.
  born: number
}
export type Docs = ReadonlyMap<string, Doc>
export type FileStore = ReturnType<typeof createFileStore>

export const AUTO_SAVE_MS = 1_000
// How long what saves by itself waits before it asks again whether a session
// still works in the folder.
export const SESSION_WAIT_MS = 5_000
const NEW: Omit<Doc, 'path' | 'born'> = { status: 'loading', message: null, read: null, text: '', saved: '', stamp: null, isSaving: false, problem: null, theirs: null, rev: 0 }

export const isDirty = (doc: Doc): boolean => doc.read?.kind === 'text' && doc.text !== doc.saved

// The files open in one place: a realm's folder or a quest's. It is held by the
// app, so what was typed is still here after another page or realm was looked at.
export const createFileStore = (engine: EngineApi, place: Place) => {
  let docs: Docs = new Map()
  let isAutoSaving = false
  let births = 0
  const listeners = new Set<() => void>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  const put = (path: string, over: Partial<Doc>) => {
    const doc = docs.get(path)
    if (doc === undefined) return
    docs = new Map(docs).set(path, { ...doc, ...over })
    listeners.forEach(listener => listener())
  }
  const calm = (path: string) => {
    const timer = timers.get(path)
    if (timer !== undefined) clearTimeout(timer)
    timers.delete(path)
  }

  const pathNow = (born: number | undefined): string | undefined => [...docs.values()].find(doc => doc.born === born)?.path

  // isTaken: the person picked the disk's, whatever was typed.
  const load = async (path: string, isTaken = false): Promise<void> => {
    const born = docs.get(path)?.born
    const answer = await ask(engine, () => engine.readFile(place, path))
    const now = pathNow(born)
    if (now !== undefined && now !== path) return load(now, isTaken)
    const doc = now === undefined ? undefined : docs.get(now)
    if (doc === undefined) return
    if (!answer.ok) {
      put(path, doc.status === 'ready' ? { problem: answer.message } : { status: 'failed', message: answer.message })

      return
    }
    const read = answer.data
    const text = read.kind === 'text' ? read.text : null
    // What was typed stays, and what is on the disk waits for a choice.
    if (!isTaken && isDirty(doc) && text !== doc.text) return put(path, { theirs: { text, stamp: read.stamp, isGone: false } })
    put(path, { status: 'ready', message: null, problem: null, read, text: text ?? '', saved: text ?? '', stamp: read.stamp, theirs: null, rev: doc.rev + 1 })
  }

  // By born, so a file renamed on the way is still one file. A save asked for
  // during another waits for it, and writes what was typed since.
  const saving = new Map<number, Promise<boolean>>()
  const save = (path: string): Promise<boolean> => {
    const born = docs.get(path)?.born
    if (born === undefined) return Promise.resolve(false)
    const before = saving.get(born)
    if (before !== undefined) return before.then(() => save(pathNow(born) ?? path))
    const writing = write(path).finally(() => saving.delete(born))
    saving.set(born, writing)

    return writing
  }
  const write = async (path: string): Promise<boolean> => {
    calm(path)
    const doc = docs.get(path)
    if (doc === undefined || doc.theirs !== null || doc.read?.kind !== 'text') return false
    if (!isDirty(doc)) return true
    put(path, { isSaving: true })
    const { text, stamp } = doc
    const answer = await ask(engine, () => engine.saveFile(place, path, text, stamp))
    const now = pathNow(doc.born)
    if (now === undefined) return answer.ok && answer.data.kind === 'saved'
    if (now !== path) {
      // Renamed since. A refusal was about the old name, so the new one tries for itself.
      put(now, answer.ok && answer.data.kind === 'saved' ? { isSaving: false, problem: null, saved: text, stamp: answer.data.stamp } : { isSaving: false })

      return !isDirty(docs.get(now) ?? doc)
    }
    if (!answer.ok) {
      put(path, { isSaving: false, problem: answer.message })

      return false
    }
    if (answer.data.kind === 'changed') {
      // The same text by another hand is no difference to settle.
      if (answer.data.text === text) put(path, { isSaving: false, problem: null, saved: text, stamp: answer.data.stamp })
      else put(path, { isSaving: false, problem: null, theirs: { text: answer.data.text, stamp: answer.data.stamp, isGone: answer.data.isGone } })

      return answer.data.text === text
    }
    put(path, { isSaving: false, problem: null, saved: text, stamp: answer.data.stamp })
    // More was typed while it was being written.
    later(path)

    return true
  }

  // While a session writes in this folder, half a line of yours isn't put in
  // its way: ⌘S still saves. Without an answer nobody knows, so it waits too.
  const isFree = async (): Promise<boolean> => {
    const answer = await ask(engine, () => engine.readPlace(place))

    return answer.ok && answer.data.working === null
  }
  const saveQuietly = async (path: string) => {
    const born = docs.get(path)?.born
    const canSave = await isFree()
    const now = pathNow(born)
    // Typed in, saved or renamed since: another wait has begun or none is needed.
    if (now === undefined || timers.has(now) || !isAutoSaving) return
    if (canSave) void save(now)
    else later(now, SESSION_WAIT_MS)
  }
  const later = (path: string, wait = AUTO_SAVE_MS) => {
    calm(path)
    const doc = docs.get(path)
    if (!isAutoSaving || doc === undefined || !isDirty(doc) || doc.theirs !== null) return
    timers.set(path, setTimeout(() => {
      timers.delete(path)
      void saveQuietly(path)
    }, wait))
  }

  return {
    place,
    getState: () => docs,
    subscribe: (listener: () => void) => {
      listeners.add(listener)

      return () => void listeners.delete(listener)
    },
    open: (path: string) => {
      if (docs.has(path)) return
      births += 1
      docs = new Map(docs).set(path, { ...NEW, path, born: births })
      listeners.forEach(listener => listener())
      void load(path)
    },
    retry: (path: string) => {
      put(path, { status: 'loading', message: null })
      void load(path)
    },
    edit: (path: string, text: string) => {
      put(path, { text })
      later(path)
    },
    // A text put in from outside the editor, which takes it too.
    change: (path: string, text: string) => {
      put(path, { text, rev: (docs.get(path)?.rev ?? 0) + 1 })
      later(path)
    },
    save,
    setAutoSave: (isOn: boolean) => {
      if (isOn === isAutoSaving) return
      isAutoSaving = isOn
      for (const path of docs.keys()) later(path)
    },
    // The newer file on the disk is written over, by the person's choice.
    keepMine: (path: string) => {
      const theirs = docs.get(path)?.theirs
      if (theirs == null) return
      put(path, { theirs: null, stamp: theirs.stamp, saved: theirs.text ?? `${docs.get(path)?.text ?? ''}\n` })
      void save(path)
    },
    takeTheirs: (path: string) => {
      const doc = docs.get(path)
      if (doc?.theirs == null) return
      const { text, stamp, isGone } = doc.theirs
      // No text to take here: it is read as what it is now.
      if (text === null && !isGone) return void load(path, true)
      if (text === null) {
        calm(path)
        const left = new Map(docs)
        left.delete(path)
        docs = left
        listeners.forEach(listener => listener())

        return
      }
      put(path, { theirs: null, text, saved: text, stamp, rev: doc.rev + 1 })
    },
    // Looks whether files on screen were changed by someone else. A file with
    // nothing typed in it just follows the disk.
    check: async (paths: readonly string[]) => {
      const asked = paths.filter(path => {
        const doc = docs.get(path)

        return doc?.status === 'ready' && !doc.isSaving
      })
      if (asked.length === 0) return
      const before = asked.map(path => docs.get(path)?.stamp ?? null)
      const answer = await ask(engine, () => engine.readStamps(place, asked))
      if (!answer.ok) return
      asked.forEach((path, i) => {
        const doc = docs.get(path)
        const stamp = answer.data[i] ?? null
        // A save that landed in between makes this look out of date.
        if (doc === undefined || doc.isSaving || doc.stamp !== before[i] || stamp === (doc.theirs === null ? doc.stamp : doc.theirs.stamp)) return
        if (stamp === null) put(path, { theirs: { text: null, stamp: null, isGone: true } })
        // The file it was read from is back, as after a change of branch and back.
        else if (stamp === doc.stamp) {
          put(path, { theirs: null })
          later(path)
        } else void load(path)
      })
    },
    renamed: (before: string, after: string) => {
      docs = new Map([...docs].map(([path, doc]) => {
        const next = path === before ? after : path.startsWith(`${before}/`) ? `${after}${path.slice(before.length)}` : path
        if (next !== path) calm(path)

        return [next, { ...doc, path: next }]
      }))
      listeners.forEach(listener => listener())
      for (const path of docs.keys()) later(path)
    },
    forget: (path: string) => {
      calm(path)
      const left = new Map(docs)
      left.delete(path)
      docs = left
      listeners.forEach(listener => listener())
    },
    unsaved: (): string[] => [...docs.values()].filter(isDirty).map(doc => doc.path),
    // For a window that closes: what saves by itself doesn't wait its second,
    // and a save that is on its way is waited for.
    saveAll: async (isEvery: boolean) => {
      if (!isEvery && (!isAutoSaving || [...docs.values()].every(doc => !isDirty(doc)) || !(await isFree()))) return
      await Promise.all([...docs.values()].filter(isDirty).map(({ path }) => save(path)))
    },
  }
}

export const keyOfPlace = (place: Place): string => `${place.realm}/${place.questId ?? ''}`

// Every place's files, for as long as the window lives.
export const fileStores = (engine: EngineApi) => {
  const all = new Map<string, FileStore>()
  let isAutoSaving = false
  let told = ''
  const tell = (isAnswer: boolean) => {
    const names = [...all.values()].flatMap(store => store.unsaved())
    // Said when it changes, not at every key.
    if (!isAnswer && names.join('\n') === told) return
    told = names.join('\n')
    void ask(engine, () => engine.tellUnsaved(names, isAnswer))
  }
  const of = (place: Place): FileStore => {
    const key = keyOfPlace(place)
    const known = all.get(key)
    if (known !== undefined) return known
    const store = createFileStore(engine, place)
    store.setAutoSave(isAutoSaving)
    store.subscribe(() => tell(false))
    all.set(key, store)

    return store
  }
  const runs = notebookRuns(engine, of)

  return {
    // What the app hears before it lets the window go; a window that starts
    // has nothing unsaved.
    watch: () => {
      void ask(engine, () => engine.tellUnsaved([], false))
      const stops = [
        runs.watch(),
        engine.onSaveAll(isEvery => void Promise.all([...all.values()].map(store => store.saveAll(isEvery))).finally(() => tell(true))),
      ]

      return () => stops.forEach(stop => stop())
    },
    of,
    runs,
    // One place's, without making it one that is held.
    openIn: (place: Place) => ({
      unsaved: () => all.get(keyOfPlace(place))?.unsaved() ?? [],
      save: async () => { await all.get(keyOfPlace(place))?.saveAll(true) },
    }),
    // For every place, on screen or not.
    setAutoSave: (isOn: boolean) => {
      isAutoSaving = isOn
      all.forEach(store => store.setAutoSave(isOn))
    },
    all: () => [...all.values()],
  }
}
export type FileStores = ReturnType<typeof fileStores>
