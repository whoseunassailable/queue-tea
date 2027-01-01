import type { HelperJob } from '../../../../shared/engine_api'

// The jobs that ask something they didn't ask at the last look.
export const newAsks = (): ((jobs: readonly HelperJob[]) => HelperJob[]) => {
  let seen = new Set<string>()

  return jobs => {
    const keyed = jobs.map(job => ({ job, keys: job.asks.map(ask => `${job.helper} ${job.started} ${ask.id}`) }))
    const fresh = keyed.filter(({ keys }) => keys.some(key => !seen.has(key))).map(({ job }) => job)
    seen = new Set(keyed.flatMap(({ keys }) => keys))

    return fresh
  }
}
