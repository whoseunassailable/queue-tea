import type { Budget, Experiment, ModelPin, Profile } from '../../../../../hooks/features/teach/domain/entities/records'
import type { RuntimeGateway } from '../../../../../hooks/features/teach/domain/repositories/runtime_gateway'
import { parseRecord, seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { localPilot, PilotFailure, type LocalPilot } from './local_pilot'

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

// Bound the HTTP envelope too, even when the server omits Content-Length.
async function readJson(response: Response) {
  if (!response.body) throw new Error('Empty Ollama reply')
  const reader = response.body.getReader()
  const chunks: Buffer[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 1_000_000) throw new Error('Oversized Ollama reply')
      chunks.push(Buffer.from(value))
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } finally {
    await reader.cancel()
  }
}

// Fixed loopback endpoints only. No redirects, tools or model installation.
function adapter(port: 11434 | 11435) {
  async function request(path: 'version' | 'tags' | 'status' | 'generate' | 'ps', body?: object, signal?: AbortSignal) {
    signal?.throwIfAborted()
    const timeout = AbortSignal.timeout(body ? 45000 : 3000)
    const response = await fetch(`http://127.0.0.1:${port}/api/${path}`, {
      redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error('Ollama unavailable')
    }
    return readJson(response)
  }

  const probe = async (signal?: AbortSignal): ReturnType<RuntimeGateway['probe']> => {
    const [info, tags] = await Promise.all([request('version', undefined, signal), request('tags', undefined, signal)])
    if (!Array.isArray(tags?.models)) throw new Error('Invalid Ollama inventory')
    const version = label(info?.version)
    const pins: ModelPin[] = []
    for (const entry of tags.models) {
      const pin = localPin(entry, version ? 'ollama:' + version : null)
      if (pin) pins.push(pin)
    }
    return pins
  }

  async function resolve({ model }: Profile, signal?: AbortSignal) {
    try {
      const installed = (await probe(signal)).find(pin => pin.name === model.name)
      if (!installed) return 'missing'
      if (installed.digest !== model.digest || installed.runtime !== model.runtime
        || installed.quantization !== model.quantization) return 'changed'
      return 'ready'
    } catch {
      return 'offline'
    }
  }

  async function smoke(profile: Profile, signal?: AbortSignal) {
    signal?.throwIfAborted()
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
      }, signal)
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

  async function unloaded(signal: AbortSignal) {
    const models = (await request('ps', undefined, signal))?.models
    return Array.isArray(models) && models.length === 0
  }

  async function generate(profile: Profile, input: string, seed: number, budget: Budget, signal: AbortSignal) {
    if (busy || port !== 11435) throw new PilotFailure('Isolated runtime unavailable')
    busy = true
    try {
      const model = profile.model
      if (!model.digest || !model.quantization || !model.runtime || await resolve(profile, signal) !== 'ready') {
        throw new PilotFailure('Unverified model pin')
      }
      if ((await request('status', undefined, signal))?.cloud?.disabled !== true) throw new PilotFailure('Cloud disablement unconfirmed')
      const result = await request('generate', {
        model: model.name, prompt: input, raw: false, stream: false, keep_alive: 0,
        options: { seed, temperature: 0, num_ctx: budget.contextTokens, num_predict: budget.outputTokens },
      }, signal)
      const tokens = count(result?.eval_count)
      const promptTokens = count(result?.prompt_eval_count)
      const invalid = (message: string) => new PilotFailure(message, {
        tokens, promptTokens,
        completion: result?.done_reason === 'stop' ? 'stop' : result?.done_reason === 'length' ? 'length' : 'other',
      })
      if (result?.error) throw invalid('Server reported a generation error')
      if (result?.model !== model.name) throw invalid('Response model mismatch')
      if (result.done !== true) throw invalid('Incomplete generation')
      if (result.done_reason === 'length') throw invalid('Generation stopped at length limit')
      if (result.done_reason !== 'stop') throw invalid('Unexpected completion reason')
      if (typeof result.response !== 'string' || !result.response.trim()) throw invalid('Missing or empty output')
      if (Buffer.byteLength(result.response) > budget.outputBytes) throw invalid('Output byte budget exceeded')
      if (!tokens || !promptTokens) throw invalid('Missing or invalid token counts')
      if (tokens > budget.outputTokens) throw invalid('Output token budget exceeded')
      if (promptTokens + budget.outputTokens > budget.contextTokens) throw invalid('Context reservation exceeded')
      const after = await resolve(profile, signal)
      if (after === 'changed') throw invalid('Model pin changed after generation')
      if (after !== 'ready') throw invalid('Model unavailable after generation')
      return { output: result.response as string, tokens, promptTokens }
    } finally {
      busy = false
    }
  }

  return { probe, resolve, baseline, smoke, unloaded, generate }
}

export type PilotRuntime = Pick<ReturnType<typeof adapter>, 'unloaded' | 'generate'>
const isolated = adapter(11435)
const smokeApi = ({ probe, resolve, baseline, smoke }: ReturnType<typeof adapter>) => ({ probe, resolve, baseline, smoke })
export const ollama = { ...smokeApi(adapter(11434)), isolated: smokeApi(isolated) }
export const pairedOllama = (run: Experiment, source: LocalPilot) => localPilot(run, source, isolated)
