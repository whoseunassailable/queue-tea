import type { Host } from '../../../../../hooks/core/host/host'
import type { Logger } from '../../../core/logger'
import { isModelName } from '../../../../shared/chat'
import type { LocalRuns } from './claude_code'

// The folders whose quest runs on a model on this computer, kept so a restart
// doesn't open the same quest with another model.
export const localRuns = (d: { host: Host; home: string; log: Logger; write: (path: string, text: string) => Promise<unknown> }): LocalRuns => {
  const file = `${d.home}/.queue-tea/local_runs.json`
  let last: Promise<unknown> = Promise.resolve()
  const read = async (): Promise<Record<string, string>> => {
    if (!(await d.host.exists(file))) return {}
    const kept: unknown = JSON.parse(await d.host.read(file))
    if (typeof kept !== 'object' || kept === null || Array.isArray(kept)) throw new Error('local_runs.json is not a list of folders')

    return Object.fromEntries(Object.entries(kept).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && isModelName(entry[1])))
  }

  return {
    // A list that can't be read stops the start: guessing could send a local
    // quest's files elsewhere.
    modelIn: async folder => (await read())[folder] ?? null,
    keep: (folder, model) => {
      const next = last.catch(() => {}).then(async () => {
        const kept = await read()
        if ((kept[folder] ?? null) === model) return
        if (model === null) delete kept[folder]
        else kept[folder] = model
        const made = await d.host.makeDirs(`${d.home}/.queue-tea`)
        if (made.exitCode !== 0) throw new Error(made.stderr)
        await d.write(file, JSON.stringify(kept))
      })
      last = next

      return next
    },
  }
}

// Codex on Ollama's model, by Codex's own switches.
export const localArgs = (model: string | null): string[] => (model === null ? [] : ['--oss', '--local-provider', 'ollama', '-m', model])
