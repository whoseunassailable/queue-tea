export type QueuedQuest = {
  id: string
  title: string
  waitsFor: string[]
  note: string | null
  score: number
}
export type RunningQuest = { id: string; title: string }
export type Plan = {
  ready: { id: string; title: string }[]
  waiting: { id: string; title: string; why: Why }[]
}
export type Why =
  | { kind: 'after'; titles: string[] }
  | { kind: 'note'; note: string }
  | { kind: 'loop' }

export const planOf =
  (
    queued: readonly QueuedQuest[],
    running: readonly RunningQuest[]
  ): Plan => {
    /* --- Maps and sets --- */
    const queuedMap = new Map<string, QueuedQuest>()
    for (const q of queued) queuedMap.set(q.id, q)

    const runningSet = new Set<string>()
    for (const r of running) runningSet.add(r.id)

    /* --- Quests that wait for themselves, through any others. Each is looked
       at once per quest, so a large board takes no longer than its links. --- */
    const waitsForItself = (id: string): boolean => {
      const seen = new Set<string>()
      const next = [...(queuedMap.get(id)?.waitsFor ?? [])]
      for (let dep = next.pop(); dep !== undefined; dep = next.pop()) {
        if (dep === id) return true
        if (seen.has(dep)) continue
        seen.add(dep)
        next.push(...(queuedMap.get(dep)?.waitsFor ?? []))
      }

      return false
    }
    const loopIds = new Set([...queuedMap.keys()].filter(waitsForItself))

    /* --- Ready candidates --- */
    const readyCandidates: {
      id: string
      title: string
      score: number
      index: number
    }[] = []

    for (const [i, q] of queued.entries()) {
      const noteTrim = q.note ? q.note.trim() : ''
      if (noteTrim.length > 0) continue
      if (loopIds.has(q.id)) continue
      let blocked = false
      for (const dep of q.waitsFor) {
        if (queuedMap.has(dep) || runningSet.has(dep)) {
          blocked = true
          break
        }
      }
      if (blocked) continue
      readyCandidates.push({
        id: q.id,
        title: q.title,
        score: q.score,
        index: i
      })
    }

    /* Sort by score descending; equal scores keep input order */
    readyCandidates.sort((a, b) => b.score - a.score || a.index - b.index)

    const ready = readyCandidates.map(({ id, title }) => ({ id, title }))
    const readyIds = new Set(ready.map(({ id }) => id))

    /* --- Remaining waiting groups --- */
    const noteList: {
      id: string
      title: string
      why: Why
    }[] = []

    const loopList: {
      id: string
      title: string
      why: Why
    }[] = []

    const afterList: {
      id: string
      title: string
      why: Why
      waitsFor: string[]
    }[] = []

    for (const q of queued) {
      if (readyIds.has(q.id)) continue
      const noteTrim = q.note ? q.note.trim() : ''
      if (noteTrim.length > 0) {
        noteList.push({
          id: q.id,
          title: q.title,
          why: { kind: 'note', note: noteTrim }
        })
        continue
      }
      if (loopIds.has(q.id)) {
        loopList.push({
          id: q.id,
          title: q.title,
          why: { kind: 'loop' }
        })
        continue
      }
      const titles: string[] = []
      for (const dep of q.waitsFor) {
        const d = queuedMap.get(dep)
        if (d && !titles.includes(d.title)) titles.push(d.title)
        const r = running.find(x => x.id === dep)
        if (r && !titles.includes(r.title)) titles.push(r.title)
      }
      afterList.push({
        id: q.id,
        title: q.title,
        why: { kind: 'after', titles },
        waitsFor: q.waitsFor
      })
    }

    /* --- Order after group by dependencies --- */
    const afterMap = new Map<
      string,
      { id: string; title: string; why: Why; waitsFor: string[] }
    >()
    const afterIds: string[] = []

    for (const a of afterList) {
      afterIds.push(a.id)
      afterMap.set(a.id, {
        id: a.id,
        title: a.title,
        why: a.why,
        waitsFor: a.waitsFor
      })
    }

    const afterOrdered: {
      id: string
      title: string
      why: Why
    }[] = []
    const visitedAfter = new Set<string>()

    const dfsAfter = (id: string) => {
      if (visitedAfter.has(id)) return
      visitedAfter.add(id)
      const node = afterMap.get(id)
      if (!node) return
      for (const dep of node.waitsFor) {
        if (afterIds.includes(dep)) dfsAfter(dep)
      }
      afterOrdered.push(node)
    }

    for (const id of afterIds) dfsAfter(id)

    /* --- Final waiting order --- */
    const waiting = [
      ...afterOrdered,
      ...noteList,
      ...loopList
    ]

    return { ready, waiting }
  }
