import type { Logger } from '../../../core/logger'
import { isModelName } from '../../../../shared/chat'

// The models Ollama already has on this computer that can hold a talk. Asking
// never starts Ollama and never downloads one.
export type LocalModel = { name: string; knowsTools: boolean }
const ASK_MS = 3_000

export const localModels = (port: number, log: Logger) => {
  const known = new Map<string, string[]>()
  const ask = async (path: string, body?: object): Promise<unknown> => {
    const response = await fetch(`http://127.0.0.1:${port}/api/${path}`, { redirect: 'error', signal: AbortSignal.timeout(ASK_MS), ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
    if (!response.ok) throw new Error(`Ollama answered ${response.status}`)

    return response.json()
  }
  const skillsOf = async (name: string, digest: string): Promise<string[]> => {
    const before = known.get(digest)
    if (before !== undefined) return before
    const shown = (await ask('show', { model: name })) as { capabilities?: unknown }
    const skills = Array.isArray(shown.capabilities) ? shown.capabilities.filter((one): one is string => typeof one === 'string') : []
    known.set(digest, skills)

    return skills
  }

  // null when Ollama isn't running.
  return async (): Promise<LocalModel[] | null> => {
    let models: unknown
    try {
      models = ((await ask('tags')) as { models?: unknown }).models
    } catch {
      // Not running is the usual case for someone who doesn't use it.
      return null
    }
    const found: LocalModel[] = []
    for (const one of Array.isArray(models) ? models : []) {
      const { name, digest, remote_host: remote } = (one ?? {}) as { name?: unknown; digest?: unknown; remote_host?: unknown }
      // A cloud model is listed with the others, but its words leave the computer.
      if (typeof name !== 'string' || typeof digest !== 'string' || !isModelName(name) || (typeof remote === 'string' && remote !== '') || /[:-]cloud$/.test(name)) continue
      try {
        const skills = await skillsOf(name, digest)
        if (skills.includes('completion')) found.push({ name, knowsTools: skills.includes('tools') })
      } catch (err) {
        log.warn(`Ollama couldn't describe ${name}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    return found
  }
}
export type LocalModels = ReturnType<typeof localModels>
