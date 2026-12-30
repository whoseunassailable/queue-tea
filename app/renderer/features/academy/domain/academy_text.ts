import type { AcademyLive, AcademyRun, AcademyView } from '../../../../shared/academy'

const MB = 1024 * 1024

export const megabytes = (bytes: number): string => (bytes > 0 && bytes < MB ? 'under 1' : String(Math.round(bytes / MB)))
export const spaceLevel = (space: AcademyView['space']): 'free' | 'nearly' | 'full' =>
  space.used >= space.cap ? 'full' : space.used >= space.cap * 0.9 ? 'nearly' : 'free'

export const dayOf = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// The first eight digits, enough to tell two profiles apart by eye.
export const shortHash = (hash: string | null): string => (hash === null ? '—' : `${hash.replace('sha256:', '').slice(0, 8)}…`)

// A change in the share of right answers, as points out of 100, with its sign said.
export const points = (share: number): string => {
  const whole = Math.round(share * 100)

  return `${whole > 0 ? '+' : whole < 0 ? '−' : ''}${Math.abs(whole)} points`
}

export const spentOf = (live: AcademyLive, now: number): string => {
  const spent = Math.max(0, Math.round((now - live.startedAt) / 1000))
  const cap = Math.round(live.maxMs / 1000)

  return cap <= 120 ? `${spent} s of ${cap} at most` : `${Math.floor(spent / 60)} min of ${Math.round(cap / 60)} at most`
}

// What a finished run's chip says, and the shape beside it, so colour never carries it alone.
export const chipOf = (run: AcademyRun, isLive: boolean): { kind: 'busy' | 'good' | 'bad' | 'even' | 'off'; mark: string; word: string } => {
  if (isLive) return { kind: 'busy', mark: '◐', word: 'Running' }
  if (run.state === 'cancelled') return { kind: 'off', mark: '■', word: 'Stopped' }
  if (run.state === 'interrupted' || run.state === 'running') return { kind: 'bad', mark: '⚠', word: 'Interrupted' }
  if (run.state === 'pinned' || run.outcome === null) return { kind: 'off', mark: '○', word: 'No result' }
  switch (run.outcome) {
    case 'qualified': return { kind: 'good', mark: '●', word: 'Qualified' }
    case 'regressed': return { kind: 'bad', mark: '▼', word: 'Worse' }
    case 'unchanged': return { kind: 'even', mark: '＝', word: 'No change' }
    case 'inconclusive': return { kind: 'even', mark: '◐', word: run.isPractice ? 'Practice' : 'Inconclusive' }
    case 'invalid': return { kind: 'off', mark: '○', word: "Didn't count" }
    case 'contaminated': return { kind: 'bad', mark: '⚠', word: "Can't count" }
  }
}

export const steppedId = (ids: readonly string[], id: string | null, step: 1 | -1): string | null => {
  if (ids.length === 0) return null
  const at = id === null ? -1 : ids.indexOf(id)

  return ids[at === -1 ? 0 : Math.max(0, Math.min(ids.length - 1, at + step))] ?? null
}
