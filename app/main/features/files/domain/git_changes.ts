export type ChangeKind = 'added' | 'changed' | 'removed' | 'moved'

export type FileChange = {
  path: string
  from: string | null
  kind: ChangeKind
  added: number | null
  removed: number | null
}

export const changesOf =
  (numstat: string, nameStatus: string, untracked: string): FileChange[] => {
    const changes = new Map<string, FileChange>()

    // parse nameStatus
    const nsRaw = nameStatus.split('\0')
    const nsParts =
      nameStatus.endsWith('\0')
        ? nsRaw
        : nsRaw.slice(0, -1)
    let i = 0
    while (i < nsParts.length) {
      const status = nsParts[i]
      if (!status) {
        i++
        continue
      }
      const kindLetter = status[0]
      const kind:
        | 'added'
        | 'changed'
        | 'removed'
        | 'moved' =
        kindLetter === 'A'
          ? 'added'
          : kindLetter === 'D'
          ? 'removed'
          : kindLetter === 'R'
          ? 'moved'
          : kindLetter === 'C'
          ? 'added'
          : 'changed'

      if (kindLetter === 'R' || kindLetter === 'C') {
        if (i + 2 >= nsParts.length) break
        const fromRaw = nsParts[i + 1]
        const toRaw = nsParts[i + 2]
        if (!fromRaw || !toRaw) break
        const from = kindLetter === 'R' ? fromRaw : null
        const path = toRaw
        changes.set(path, {
          path,
          from,
          kind,
          added: null,
          removed: null
        })
        i += 3
      } else {
        if (i + 1 >= nsParts.length) break
        const pathRaw = nsParts[i + 1]
        if (!pathRaw) break
        const path = pathRaw
        changes.set(path, {
          path,
          from: null,
          kind,
          added: null,
          removed: null
        })
        i += 2
      }
    }

    // parse numstat
    const npRaw = numstat.split('\0')
    const nparts =
      numstat.endsWith('\0')
        ? npRaw
        : npRaw.slice(0, -1)
    let j = 0
    while (j < nparts.length) {
      const raw = nparts[j]
      if (!raw) {
        j++
        continue
      }
      const firstTab = raw.indexOf('\t')
      const secondTab =
        firstTab === -1
          ? -1
          : raw.indexOf('\t', firstTab + 1)
      if (firstTab === -1 || secondTab === -1) break
      const addedStr = raw.slice(0, firstTab)
      const removedStr = raw.slice(firstTab + 1, secondTab)
      const rest = raw.slice(secondTab + 1)
      const added =
        addedStr === '-'
          ? null
          : Number(addedStr)
      const removed =
        removedStr === '-'
          ? null
          : Number(removedStr)

      if (rest === '') {
        if (j + 2 >= nparts.length) break
        const newPathRaw = nparts[j + 2]
        if (!newPathRaw) break
        const path = newPathRaw
        const change = changes.get(path)
        if (change) {
          change.added = added
          change.removed = removed
        }
        j += 3
      } else {
        const path = rest
        const change = changes.get(path)
        if (change) {
          change.added = added
          change.removed = removed
        }
        j += 1
      }
    }

    // untracked
    const uPartsRaw = untracked.split('\0')
    const uParts =
      untracked.endsWith('\0')
        ? uPartsRaw
        : uPartsRaw.slice(0, -1)
    let k = 0
    while (k < uParts.length) {
      const rawPath = uParts[k]
      if (!rawPath) {
        k++
        continue
      }
      const path = rawPath as string
      if (!changes.has(path)) {
        changes.set(path, {
          path,
          from: null,
          kind: 'added',
          added: null,
          removed: null
        })
      }
      k++
    }

    const result = Array.from(changes.values())
    result.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

    return result
  }

export const totalsOf = (changes: FileChange[]) => {
  const files = changes.length
  let added = 0
  let removed = 0
  for (const c of changes) {
    added += c.added ?? 0
    removed += c.removed ?? 0
  }

  return { files, added, removed }
}
