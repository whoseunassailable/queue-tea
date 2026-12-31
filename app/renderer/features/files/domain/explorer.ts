export type Entry = {
  name: string
  kind: 'folder' | 'file'
  isIgnored: boolean
}
export type FolderState =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; entries: Entry[] }
export type Row =
  | {
      kind: 'folder'
      path: string
      name: string
      depth: number
      isOpen: boolean
      isIgnored: boolean
    }
  | {
      kind: 'file'
      path: string
      name: string
      depth: number
      isIgnored: boolean
    }
  | { kind: 'loading' | 'empty'; path: string; depth: number }
  | {
      kind: 'failed'
      path: string
      depth: number
      message: string
    }

export const rowsOf = (
  folders: ReadonlyMap<string, FolderState>,
  open: ReadonlySet<string>
) => {
  const entryComparator = (a: Entry, b: Entry) => {
    const kindCmp =
      a.kind === b.kind
        ? 0
        : a.kind === 'folder'
        ? -1
        : 1
    if (kindCmp !== 0) return kindCmp
    const cmp = a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: 'base'
    })
    if (cmp !== 0) return cmp
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  }

  const addEntryRows = (
    entry: Entry,
    parentPath: string,
    depth: number,
    ignoredAbove: boolean
  ): Row[] => {
    const isIgnored = ignoredAbove || entry.isIgnored
    if (entry.kind === 'folder') {
      const folderPath =
        parentPath === ''
          ? entry.name
          : parentPath + '/' + entry.name
      const rows: Row[] = [
        {
          kind: 'folder',
          path: folderPath,
          name: entry.name,
          depth,
          isOpen: open.has(folderPath),
          isIgnored
        }
      ]
      if (open.has(folderPath)) {
        const state = folders.get(folderPath)
        const childDepth = depth + 1
        if (state === undefined || state.status === 'loading') {
          rows.push({ kind: 'loading', path: folderPath, depth: childDepth })
        } else if (state.status === 'failed') {
          rows.push({
            kind: 'failed',
            path: folderPath,
            depth: childDepth,
            message: state.message
          })
        } else {
          const ready = state as Extract<FolderState, { status: 'ready' }>
          const subs = ready.entries
          if (subs.length === 0) {
            rows.push({ kind: 'empty', path: folderPath, depth: childDepth })
          } else {
            const sorted = [...subs].sort(entryComparator)
            for (const sub of sorted) {
              rows.push(...addEntryRows(sub, folderPath, childDepth, isIgnored))
            }
          }
        }
      }
      return rows
    } else {
      const filePath =
        parentPath === '' ? entry.name : parentPath + '/' + entry.name
      return [
        {
          kind: 'file',
          path: filePath,
          name: entry.name,
          depth,
          isIgnored
        }
      ]
    }
  }

  const rows: Row[] = []
  const rootState = folders.get('')
  if (rootState === undefined || rootState.status === 'loading') {
    rows.push({ kind: 'loading', path: '', depth: 0 })
  } else if (rootState.status === 'failed') {
    rows.push({
      kind: 'failed',
      path: '',
      depth: 0,
      message: rootState.message
    })
  } else {
    const ready = rootState as Extract<FolderState, { status: 'ready' }>
    const entries = ready.entries
    if (entries.length === 0) {
      rows.push({ kind: 'empty', path: '', depth: 0 })
    } else {
      const sorted = [...entries].sort(entryComparator)
      for (const entry of sorted) {
        rows.push(...addEntryRows(entry, '', 0, false))
      }
    }
  }
  return rows
}

export const parentOf = (path: string) => {
  const idx = path.lastIndexOf('/')
  return idx === -1 ? '' : path.slice(0, idx)
}

export const opensFor = (path: string) => {
  const segs = path.split('/')
  const res: string[] = []
  for (let i = 1; i < segs.length; i++) {
    const pref = segs.slice(0, i).join('/')
    if (pref) res.push(pref)
  }
  return res
}

export const stepFrom = (
  rows: Row[],
  path: string | null,
  key: 'ArrowDown' | 'ArrowUp' | 'Home' | 'End'
) => {
  const isFolFile = (r: Row) => r.kind === 'folder' || r.kind === 'file'
  const indices: number[] = []
  rows.forEach((row, i) => {
    if (isFolFile(row)) indices.push(i)
  })
  if (indices.length === 0) return null
  let currIdx: number | null = null
  if (path) {
    const idx = rows.findIndex(
      row => isFolFile(row) && row.path === path
    )
    if (idx !== -1) currIdx = idx
  }
  let targetIdx: number = -1
  if (key === 'Home') {
    const first = indices[0]
    targetIdx = first !== undefined ? first : -1
  } else if (key === 'End') {
    const last = indices[indices.length - 1]
    targetIdx = last !== undefined ? last : -1
  } else if (key === 'ArrowDown') {
    if (currIdx === null) {
      const first = indices[0]
      targetIdx = first !== undefined ? first : -1
    } else {
      const next = indices.find(i => i > currIdx)
      targetIdx = next !== undefined ? next : currIdx
    }
  } else {
    if (currIdx === null) {
      const last = indices[indices.length - 1]
      targetIdx = last !== undefined ? last : -1
    } else {
      const prevArr = indices.filter(i => i < currIdx)
      if (prevArr.length > 0) {
        const prevIndex = prevArr[prevArr.length - 1]
        if (prevIndex !== undefined) targetIdx = prevIndex
      } else {
        targetIdx = currIdx
      }
    }
  }
  if (targetIdx === -1) return null
  const out = rows[targetIdx]
  return out ? out.path : null
}
