import { afterEach, expect, it, vi } from 'vitest'
import { parseRecord } from '../../../../../hooks/features/teach/domain/services/parse'
import { ollama } from './ollama'

const model = { name: 'llama3.2:latest', digest: 'a'.repeat(64), capabilities: ['completion'] }
const profile = { realm: 'queue-tea-d6ac8b', role: 'tea-dd', id: 'smoke', created: '2026-12-20T10:00:00Z' }
const reply = vi.fn()
afterEach(() => { vi.unstubAllGlobals(); reply.mockReset() })

function server() {
  const routes: Record<string, unknown> = {
    version: { version: '0.40.25' }, tags: { models: [model] }, status: { cloud: { disabled: true } },
    generate: { model: model.name, done: true, done_reason: 'stop', response: 'OK', eval_count: 2, total_duration: 123 },
  }
  vi.stubGlobal('fetch', reply.mockImplementation((url: string) => Response.json(routes[url.split('/').pop()!])))
  return routes
}

it('pins a scoped baseline and keeps it readable across drift, absence and outages', async () => {
  const routes = server()
  const [pin] = await ollama.probe()
  expect(pin).toEqual({ name: model.name, digest: model.digest, runtime: 'ollama:0.40.25', quantization: null })
  const saved = ollama.baseline(profile, pin!)
  routes.tags = { models: [{ ...model, digest: 'b'.repeat(64) }] }
  expect(await ollama.resolve(saved)).toBe('changed')
  routes.tags = { models: [] }
  expect(await ollama.resolve(saved)).toBe('missing')
  reply.mockRejectedValue(new Error())
  expect(await ollama.resolve(saved)).toBe('offline')
  expect(parseRecord(saved, profile.realm, 'profile').ok).toBe(true)
})

it('rejects remote and incomplete identities before generating', async () => {
  const routes = server()
  routes.tags = { models: [{ ...model, remote_host: 'remote' }, { ...model, digest: 'abc' }] }
  expect(await ollama.probe()).toEqual([])
})

it('requires positive cloud disablement and reports unavailable counters as null', async () => {
  const routes = server()
  const saved = ollama.baseline(profile, (await ollama.probe())[0]!)
  await expect(ollama.smoke({ ...saved, prompt: 'different' })).rejects.toThrow('sealed')
  routes.status = {}
  await expect(ollama.smoke(saved)).rejects.toThrow(/cloud/i)
  expect(reply.mock.calls.some(([url]) => url.endsWith('/generate'))).toBe(false)
  routes.status = { cloud: { disabled: true } }
  expect(await ollama.smoke(saved)).toMatchObject({ eval_count: 2, prompt_eval_count: null, total_duration: 123 })
  for (const [url, init] of reply.mock.calls) {
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:11434\/api\/(status|version|tags|generate)$/)
    expect(init.redirect).toBe('error')
  }
})

it('refuses a changed runtime and incomplete generation', async () => {
  const routes = server()
  const saved = ollama.baseline(profile, (await ollama.probe())[0]!)
  routes.version = { version: '0.41.0' }
  await expect(ollama.smoke(saved)).rejects.toThrow('changed')
  routes.version = { version: '0.40.25' }
  routes.generate = { done: false, response: 'partial' }
  await expect(ollama.smoke(saved)).rejects.toThrow('Incomplete')
})

it.skipIf(process.env.TEACH_PROBE !== '1')('resolves the installed inventory without inference', async () => {
  const pins = await ollama.probe()
  expect(pins.length).toBeGreaterThan(0)
  for (const pin of pins) {
    expect(await ollama.resolve(ollama.baseline(profile, pin))).toBe('ready')
  }
  console.log(pins.length, 'local profiles resolved')
})

it.skipIf(!process.env.TEACH_SMOKE_MODEL)('checks an explicitly selected installed model', async () => {
  const runtime = process.env.TEACH_SMOKE_PORT === '11435' ? ollama.isolated : ollama
  const pin = (await runtime.probe()).find(p => p.name === process.env.TEACH_SMOKE_MODEL)
  if (!pin) throw new Error('Model unavailable')
  const saved = runtime.baseline({ ...profile, created: new Date().toISOString() }, pin)
  console.log(saved.model, saved.hash, await runtime.smoke(saved))
}, 70000)

it('forwards Stop to generation and rejects a pre-cancelled request', async () => {
  server()
  const saved = ollama.baseline(profile, (await ollama.probe())[0]!)
  const controller = new AbortController()
  const mock = reply.getMockImplementation()!
  reply.mockImplementation((url: string, init: RequestInit) => {
    if (!url.endsWith('/generate')) return mock(url)
    controller.abort()
    init.signal!.throwIfAborted()
    throw new Error('missing cancellation')
  })
  await expect(ollama.smoke(saved, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  reply.mockClear()
  await expect(ollama.smoke(saved, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(reply).not.toHaveBeenCalled()
})

it.skipIf(process.env.TEACH_CANCEL_SMOKE !== '1' || process.env.TEACH_SMOKE_PORT !== '11435' ||
  !process.env.TEACH_SMOKE_MODEL)('cancels isolated generation after dispatch', async () => {
  const runtime = ollama.isolated
  const pin = (await runtime.probe()).find(p => p.name === process.env.TEACH_SMOKE_MODEL)
  if (!pin) throw new Error('Model unavailable')
  const saved = runtime.baseline({ ...profile, created: new Date().toISOString() }, pin)
  const controller = new AbortController()
  const send = globalThis.fetch
  let dispatched = false
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const response = send(url, init)
    if (url.endsWith('/generate')) {
      dispatched = true
      setTimeout(() => controller.abort(), 400)
    }
    return response
  })
  await expect(runtime.smoke(saved, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(dispatched).toBe(true)
  expect(await runtime.resolve(saved)).toBe('ready')
  console.log('Cancelled isolated request', saved.model.digest, saved.hash)
}, 70000)
