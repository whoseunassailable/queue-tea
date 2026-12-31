import { useCallback, useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import type { FolderState } from '../../domain/explorer'
import type { Docs, FileStore } from './file_store'

// How often the folders and files on screen are compared with the disk.
export const LOOK_MS = 3_000

export const useDocs = (store: FileStore): Docs => {
  const [docs, setDocs] = useState(store.getState)
  useEffect(() => {
    setDocs(store.getState())

    return store.subscribe(() => setDocs(store.getState()))
  }, [store])

  return docs
}

// The folders of a place as they are read: the top one and every open one, read
// again while the window is in front.
export const useFolders = (engine: EngineApi, place: Place, open: ReadonlySet<string>) => {
  const [folders, setFolders] = useState<ReadonlyMap<string, FolderState>>(new Map())
  const [isCut, setCut] = useState(false)
  const latest = useRef({ open, isHere: true, number: 0 })
  latest.current.open = open
  const read = useCallback(async (path: string) => {
    const { number } = latest.current
    const answer = await ask(engine, () => engine.readFolder(place, path))
    if (!latest.current.isHere || number !== latest.current.number) return
    const next: FolderState = answer.ok ? { status: 'ready', entries: answer.data.entries } : { status: 'failed', message: answer.message }
    if (answer.ok && answer.data.isCut) setCut(true)
    // The same as before draws nothing again.
    setFolders(was => (JSON.stringify(was.get(path)) === JSON.stringify(next) ? was : new Map(was).set(path, next)))
  }, [engine, place.realm, place.questId])
  const readAll = useCallback(() => ['', ...latest.current.open].forEach(path => void read(path)), [read])

  useEffect(() => {
    latest.current.isHere = true
    latest.current.number += 1
    setFolders(new Map())
    setCut(false)
    readAll()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') readAll()
    }, LOOK_MS)

    return () => {
      latest.current.isHere = false
      clearInterval(timer)
    }
  }, [readAll])
  // A folder just opened is read at once.
  useEffect(() => {
    for (const path of open) if (!folders.has(path)) void read(path)
  }, [open, read])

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
