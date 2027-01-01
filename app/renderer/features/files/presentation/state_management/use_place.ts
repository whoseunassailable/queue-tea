import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { opensFor } from '../../domain/explorer'
import type { FolderState } from '../../domain/explorer'
import type { Docs, FileStore } from './file_store'

// How often the folders and files on screen are compared with the disk, and
// what changed is asked of git.
export const LOOK_MS = 3_000
export const CHANGES_LOOK_MS = 5_000

// Looks again every so often, while the window is in front.
export const useLook = (look: () => void, everyMs: number) => {
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && look(), everyMs)

    return () => clearInterval(timer)
  }, [look, everyMs])
}

export const useDocs = (store: FileStore): Docs => {
  const [docs, setDocs] = useState(store.getState)
  useEffect(() => {
    setDocs(store.getState())

    return store.subscribe(() => setDocs(store.getState()))
  }, [store])

  return docs
}

// The folders of a place as they are read: the top one and every open one that
// is on screen, read again while the window is in front.
export const useFolders = (engine: EngineApi, place: Place, open: ReadonlySet<string>) => {
  const [folders, setFolders] = useState<ReadonlyMap<string, FolderState>>(new Map())
  const [isCut, setCut] = useState(false)
  // One in a closed folder is open still, but nothing of it shows.
  const seen = useMemo(() => ['', ...[...open].filter(path => opensFor(path).every(above => open.has(above)))], [open])
  const latest = useRef({ seen, isHere: true, number: 0, read: new Set<string>(), cut: new Set<string>() })
  latest.current.seen = seen
  const read = useCallback(async (path: string) => {
    const { number } = latest.current
    const answer = await ask(engine, () => engine.readFolder(place, path))
    if (!latest.current.isHere || number !== latest.current.number) return
    const next: FolderState = answer.ok ? { status: 'ready', entries: answer.data.entries } : { status: 'failed', message: answer.message }
    const { cut } = latest.current
    if (answer.ok && answer.data.isCut) cut.add(path)
    else cut.delete(path)
    setCut(latest.current.seen.some(one => cut.has(one)))
    // The same as before draws nothing again.
    setFolders(was => (JSON.stringify(was.get(path)) === JSON.stringify(next) ? was : new Map(was).set(path, next)))
  }, [engine, place.realm, place.questId])
  const readAll = useCallback(() => {
    latest.current.read = new Set(latest.current.seen)
    latest.current.seen.forEach(path => void read(path))
  }, [read])

  useEffect(() => {
    latest.current.isHere = true
    latest.current.number += 1
    setFolders(new Map())
    setCut(false)
    latest.current.cut.clear()
    readAll()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') readAll()
    }, LOOK_MS)

    return () => {
      latest.current.isHere = false
      clearInterval(timer)
    }
  }, [readAll])
  // A folder just opened is read at once, also when it was open before.
  useEffect(() => {
    const before = latest.current.read
    latest.current.read = new Set(seen)
    for (const path of seen) if (!before.has(path)) void read(path)
  }, [seen, read])

  return { folders, isCut, refresh: readAll }
}

// Files on screen that someone else changes are noticed within a few seconds,
// and at once when they or the window come to the front.
export const useWatched = (store: FileStore, shown: readonly string[]) => {
  const key = shown.join('\n')
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') void store.check(shown)
    }
    // One that was open before may have changed since it was last on screen.
    look()
    const timer = setInterval(look, LOOK_MS)
    window.addEventListener('focus', look)

    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', look)
    }
  }, [store, key])
}
