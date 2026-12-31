import type { EngineApi } from '../../../../../shared/engine_api'
import type { FileRead, Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { notebookRuns } from './notebook_runs'

// One open file. text is what the editor holds and saved what the disk was
// last known to hold; theirs is a newer file on the disk that waits for a
// choice, with null for its text when the file is gone.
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
  theirs: { text: string | null; stamp: string | null } | null
  // Goes up when the text is replaced from the disk, so the editor takes it.
  rev: number
  // Stays the same when the file is renamed, and is another when it is closed
  // and opened again, so an answer that comes late finds the file it is about.
  born: number
}
export type Docs = ReadonlyMap<string, Doc>
export type FileStore = ReturnType<typeof createFileStore>

export const AUTO_SAVE_MS = 1_000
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

  const load = async (path: string): Promise<void> => {
    const born = docs.get(path)?.born
    const answer = await ask(engine, () => engine.readFile(place, path))
    const now = pathNow(born)
    if (now !== undefined && now !== path) return load(now)
    const doc = now === undefined ? undefined : docs.get(now)
    if (doc === undefined) return
    if (!answer.ok) {
      put(path, doc.status === 'ready' ? { problem: answer.message } : { status: 'failed', message: answer.message })

      return
    }
    const read = answer.data
    const text = read.kind === 'text' ? read.text : ''
    const stamp = read.kind === 'tooBig' ? null : read.stamp
    // Typed while it was being read: what is on the disk waits for a choice.
    if (isDirty(doc) && read.kind === 'text' && text !== doc.text) return put(path, { theirs: { text, stamp } })
    put(path, { status: 'ready', message: null, problem: null, read, text, saved: text, stamp, theirs: null, rev: doc.rev + 1 })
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
      else put(path, { isSaving: false, problem: null, theirs: { text: answer.data.text, stamp: answer.data.stamp } })

      return answer.data.text === text
    }
    put(path, { isSaving: false, problem: null, saved: text, stamp: answer.data.stamp })
    // More was typed while it was being written.
    later(path)

    return true
  }

  const later = (path: string) => {
    calm(path)
    const doc = docs.get(path)
    if (!isAutoSaving || doc === undefined || !isDirty(doc) || doc.theirs !== null) return
    timers.set(path, setTimeout(() => void save(path), AUTO_SAVE_MS))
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
    save,
    setAutoSave: (isOn: boolean) => {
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
      const { text, stamp } = doc.theirs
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

        return doc?.status === 'ready' && !doc.isSaving && doc.theirs === null
      })
      if (asked.length === 0) return
      const before = asked.map(path => docs.get(path)?.stamp ?? null)
      const answer = await ask(engine, () => engine.readStamps(place, asked))
      if (!answer.ok) return
      asked.forEach((path, i) => {
        const doc = docs.get(path)
        const stamp = answer.data[i] ?? null
        // A save that landed in between makes this look out of date.
        if (doc === undefined || doc.isSaving || doc.stamp !== before[i] || stamp === doc.stamp) return
        if (stamp === null) put(path, { theirs: { text: null, stamp: null } })
        else void load(path)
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
      if (!isEvery && !isAutoSaving) return
      await Promise.all([...docs.values()].filter(isDirty).map(({ path }) => save(path)))
    },
  }
}

export const keyOfPlace = (place: Place): string => `${place.realm}/${place.questId ?? ''}`

// Every place's files, for as long as the window lives.
export const fileStores = (engine: EngineApi) => {
  const all = new Map<string, FileStore>()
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
    all: () => [...all.values()],
  }
}
export type FileStores = ReturnType<typeof fileStores>
