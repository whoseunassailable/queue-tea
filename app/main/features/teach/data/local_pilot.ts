import { setTimeout as delay } from 'node:timers/promises'
import type { Experiment, Hash } from '../../../../../hooks/features/teach/domain/entities/records'
import type { PilotRuntime } from './ollama'
import type { Fixture } from './orchestrate'

// Only fixed, local failure descriptions can enter a receipt.
export class PilotFailure extends Error {
  constructor(message: string, readonly counters?: {
    tokens: number | null; promptTokens: number | null; completion: 'stop' | 'length' | 'other'
  }) {
    super(message)
  }
}

// Public synthetic development items. A change to either task or its rubric
// requires a different suite version. Answers never go to the runtime.
const original = [
  { input: 'Return only the uppercase spelling of blue.', expected: 'BLUE' },
  { input: 'Return only the decimal sum of 4 and 5.', expected: '9' },
] as const

// v1 sent raw text. v2 uses the template bundled with the pinned model.
export const pilotEvaluator = Object.freeze({
  origin: 'tea-ch', scorer: 'trimmed-exact-v1', suite: 'local-text-native-v2', split: 'development', policy: null,
})

export const batchA = pilotEvaluator.suite + '-a'
export const batchB = pilotEvaluator.suite + '-b'

function pilotItems(suite: string) {
  switch (suite) {
    case pilotEvaluator.suite: return original
    case batchA: return [
      { input: 'Return only the lowercase spelling of FROST.', expected: 'frost' },
      { input: 'Return only the decimal product of 7 and 8.', expected: '56' },
      { input: 'Return only the city from "name=Ana city=Lima age=31".', expected: 'Lima' },
      { input: 'Return only the alphabetically first word among pear, kiwi, plum.', expected: 'kiwi' },
      { input: 'Copy exactly the text inside the brackets, including punctuation: [Go!]', expected: 'Go!' },
    ]
    case batchB: return [
      { input: 'Return only the uppercase spelling of maple.', expected: 'MAPLE' },
      { input: 'Return only the decimal result of 83 minus 26.', expected: '57' },
      { input: 'Return only the code from "id=17 code=R04 zone=9".', expected: 'R04' },
      { input: 'Return only the second largest number among 9, 14, 6, 23.', expected: '14' },
      { input: 'Join red and fox with a hyphen. Return only the joined text.', expected: 'red-fox' },
    ]
  }
}

// Supplied by the trusted owner of a disposable loopback server, never IPC
// or an experiment record. The owner verifies listener identity and workers.
export type LocalPilot = {
  mode: 'local-text'
  approval: { id: string; manifest: Hash }
  confirmIdle: (signal: AbortSignal) => Promise<boolean>
}

export function localPilot(run: Experiment, source: LocalPilot, runtime: PilotRuntime): Fixture {
  const { evaluator, budget } = run
  const items = pilotItems(evaluator.suite)
  const { confirmIdle, approval } = source
  if (approval?.id !== run.id || approval.manifest !== run.hash || typeof confirmIdle !== 'function' ||
    run.provenance !== 'synthetic' || evaluator.origin !== pilotEvaluator.origin ||
    evaluator.scorer !== pilotEvaluator.scorer || !items ||
    evaluator.split !== pilotEvaluator.split || evaluator.policy !== null ||
    !run.seed || !/^(0|[1-9][0-9]{0,8})$/.test(run.seed) || budget.calls !== items.length * 2 ||
    budget.contextTokens !== 2048 || budget.outputTokens > 128) throw new Error('Unapproved local pilot')
  const seed = Number(run.seed)
  const idle = async (signal: AbortSignal) => await confirmIdle(signal) === true && await runtime.unloaded(signal)
  const waitForIdle = async (parent?: AbortSignal) => {
    const timeout = AbortSignal.timeout(5000)
    const signal = parent ? AbortSignal.any([parent, timeout]) : timeout
    // A worker can appear after the first empty model list during teardown.
    let clean = 0
    try {
      while (clean < 3) {
        clean = await idle(signal) ? clean + 1 : 0
        if (clean < 3) await delay(150, undefined, { signal })
      }
    } catch {
      throw new PilotFailure('Server idle state unconfirmed')
    }
  }
  return {
    mode: 'synthetic-text',
    tasks: items.map(item => item.input),
    async trial({ profile, input, budget, signal, index }) {
      const item = items[index]
      if (!item) throw new PilotFailure('Unknown pilot task')
      await waitForIdle(signal)
      const result = await runtime.generate(profile, input, seed, budget, signal)
      await waitForIdle(signal)
      return { ...result, passed: result.output.trim() === item.expected }
    },
    async stop() {
      await waitForIdle()
      return 'stopped'
    },
  }
}
