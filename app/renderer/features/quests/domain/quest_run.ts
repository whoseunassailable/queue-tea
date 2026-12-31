export type StepMark = 'done' | 'now' | 'next' | 'failed'
export type RunStep = { text: string; mark: StepMark }
export type RunEvent = { at: number; kind: 'commit' | 'check' | 'step' | 'started'; text: string; isOk: boolean | null }
export type RunInput = {
  started: string | null
  stages: { name: string; mark: 'done' | 'now' | 'next' }[]
  steps: { text: string; mark: 'done' | 'now' | 'next' }[]
  checks: { command: string; isOk: boolean; at: string }[]
  commits: { message: string; at: string }[]
  step: { text: string; at: string } | null
}

export const stepsOf = (from: RunInput): RunStep[] => {
  const source = from.steps.length > 0 ? from.steps : from.stages
  const out = source.map(s => ({
    text: 'text' in s ? s.text : s.name,
    mark: s.mark as StepMark
  }))

  const validChecks = from.checks.filter(c => !Number.isNaN(Date.parse(c.at)))
  if (validChecks.length > 0) {
    const latestCheck = validChecks.reduce((a, b) => {
      const ta = Date.parse(a.at)
      const tb = Date.parse(b.at)
      return ta > tb ? a : b
    })
    if (!latestCheck.isOk) {
      const idx = out.findIndex(s => s.mark === 'now')
      if (idx >= 0) {
        const step = out[idx]
        if (step) step.mark = 'failed'
      }
    }
  }

  return out
}

export const eventsOf = (from: RunInput): RunEvent[] => {
  const evs: {
    at: number
    kind: 'started' | 'check' | 'commit' | 'step'
    text: string
    isOk: boolean | null
    order: number
    subIndex: number
  }[] = []

  const pushIfDate = (
    str: string,
    kind: 'started' | 'check' | 'commit' | 'step',
    text: string,
    isOk: boolean | null,
    order: number,
    subIndex = 0
  ) => {
    const t = Date.parse(str)
    if (Number.isFinite(t)) {
      evs.push({ at: t, kind, text, isOk, order, subIndex })
    }
  }

  if (from.started) pushIfDate(from.started, 'started', '', null, 3)
  if (from.step) pushIfDate(from.step.at, 'step', from.step.text, null, 0)

  from.checks.forEach((c, i) => {
    pushIfDate(c.at, 'check', c.command, c.isOk, 1, i)
  })

  from.commits.forEach((c, i) => {
    pushIfDate(c.at, 'commit', c.message, null, 2, i)
  })

  evs.sort((a, b) => {
    if (a.at !== b.at) return b.at - a.at
    if (a.order !== b.order) return a.order - b.order
    return a.subIndex - b.subIndex
  })

  return evs.map(({ at, kind, text, isOk }) => ({ at, kind, text, isOk }))
}

export const timeText = (ms: number): string => {
  const sec = Math.floor(ms / 1000)
  if (!Number.isFinite(sec) || sec < 0) return '00m 00s'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
}
