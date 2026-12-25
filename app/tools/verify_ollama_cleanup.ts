// Called only by verify_ollama_cleanup.ps1 against its disposable server.
import { ollama } from '../main/features/teach/data/ollama'

const mode = process.env.TEACH_CLEANUP_CASE
if (!['complete', 'cancel', 'timeout'].includes(mode ?? '')) throw new Error('Choose a cleanup case')
const runtime = ollama.isolated
const pin = (await runtime.probe()).find(p => p.name === 'llama3.2:latest')
if (!pin || pin.digest !== process.env.TEACH_CLEANUP_DIGEST || !pin.runtime) throw new Error('Missing or changed pin')
const profile = runtime.baseline({
  realm: 'queue-tea-d6ac8b', role: 'tea-dd', id: 'cleanup', created: new Date().toISOString(),
}, pin)
const stop = new AbortController()
const signal = mode === 'timeout' ? AbortSignal.timeout(600) : stop.signal
let ended = 0
signal.addEventListener('abort', () => { ended = Date.now() }, { once: true })
const timer = mode === 'cancel' ? setTimeout(() => stop.abort(), 400) : undefined
try {
  const metrics = await runtime.smoke(profile, signal)
  ended = Date.now()
  if (mode !== 'complete') throw new Error('Request completed before Stop')
  console.log(JSON.stringify(metrics))
} catch (error) {
  if (mode === 'complete' || !signal.aborted || error !== signal.reason) throw error
  console.log(signal.reason.name)
} finally {
  clearTimeout(timer)
}
console.log('END_MS=' + ended)
if (await runtime.resolve(profile) !== 'ready') throw new Error('Pin changed')
