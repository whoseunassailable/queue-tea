import type { ModelPin, Profile } from '../../../../../hooks/features/teach/domain/entities/records'
import type { RuntimeGateway } from '../../../../../hooks/features/teach/domain/repositories/runtime_gateway'
import { parseRecord, seal } from '../../../../../hooks/features/teach/domain/services/parse'

const prompt = 'Reply with OK only.'
const label = (value: unknown) => typeof value === 'string' && value.trim() && value.length <= 128 ? value : null
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null

function localPin(entry: unknown, runtime: string | null): ModelPin | null {
  if (!entry || typeof entry !== 'object') return null
  const m = entry as Record<string, unknown>
  const name = label(m.name)
  const digest = label(m.digest)
  if (!name || !/^[\w.-]+(?:\/[\w.-]+)*:[\w.-]+$/.test(name) || /cloud/i.test(name)
    || m.remote_host || m.remote_model || (m.model && m.model !== name)
    || !digest || !/^[a-f0-9]{64}$/.test(digest)
    || !Array.isArray(m.capabilities) || !m.capabilities.includes('completion')) return null
  const details = m.details as Record<string, unknown> | undefined
  return { name, digest, runtime, quantization: label(details?.quantization_level) }
}

function baseline(fields: Pick<Profile, 'realm' | 'role' | 'id' | 'created'>, model: ModelPin): Profile {
  const result = seal<'profile'>({
    ...fields, version: 1, kind: 'profile', provenance: 'observed', model, prompt,
    lessons: [], tools: 'none', retrieval: 'none',
  })
  if (!result.ok) throw new Error('Invalid local profile')
  return result.value
}

let busy = false

// No configurable host, redirects, pull endpoint or user-supplied generation text.
function adapter(port: 11434 | 11435) {
  async function request(path: 'version' | 'tags' | 'status' | 'generate', body?: object) {
    const response = await fetch(`http://127.0.0.1:${port}/api/${path}`, {
      redirect: 'error', signal: AbortSignal.timeout(body ? 45000 : 3000),
      ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (!response.ok) throw new Error('Ollama unavailable')
    return response.json()
  }

  const probe: RuntimeGateway['probe'] = async () => {
    const [info, tags] = await Promise.all([request('version'), request('tags')])
    if (!Array.isArray(tags?.models)) throw new Error('Invalid Ollama inventory')
    const version = label(info?.version)
    const pins: ModelPin[] = []
    for (const entry of tags.models) {
      const pin = localPin(entry, version ? 'ollama:' + version : null)
      if (pin) pins.push(pin)
    }
    return pins
  }

  async function resolve({ model }: Profile) {
    try {
      const installed = (await probe()).find(pin => pin.name === model.name)
      if (!installed) return 'missing'
      if (installed.digest !== model.digest || installed.runtime !== model.runtime
        || installed.quantization !== model.quantization) return 'changed'
      return 'ready'
    } catch {
      return 'offline'
    }
  }

  async function smoke(profile: Profile) {
    if (busy) throw new Error('Smoke already running')
    const checked = parseRecord(profile, profile.realm, 'profile')
    if (!checked.ok || profile.prompt !== prompt || profile.lessons.length || profile.provenance !== 'observed') {
      throw new Error('Expected a sealed smoke baseline')
    }
    const snapshot = structuredClone(profile)
    busy = true
    try {
      if ((await request('status'))?.cloud?.disabled !== true) throw new Error('Cloud disablement unconfirmed')
      const state = await resolve(snapshot)
      if (state !== 'ready') throw new Error(state)
      const start = performance.now()
      const result = await request('generate', {
        model: snapshot.model.name, prompt, stream: false, keep_alive: 0,
        options: { num_ctx: 2048, num_predict: 16, temperature: 0 },
      })
      const wallMs = performance.now() - start
      if (result?.done !== true || result.error || !label(result.response)
        || result.done_reason === 'length' || result.model !== snapshot.model.name
        || await resolve(snapshot) !== 'ready') throw new Error('Incomplete or changed Ollama run')
      return {
        wallMs,
        done_reason: label(result.done_reason),
        prompt_eval_count: count(result.prompt_eval_count), eval_count: count(result.eval_count),
        total_duration: count(result.total_duration), load_duration: count(result.load_duration),
        prompt_eval_duration: count(result.prompt_eval_duration), eval_duration: count(result.eval_duration),
      }
    } finally {
      busy = false
    }
  }

  return { probe, resolve, baseline, smoke }
}

export const ollama = { ...adapter(11434), isolated: adapter(11435) }
