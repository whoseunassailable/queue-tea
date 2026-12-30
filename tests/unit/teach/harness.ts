// Tea-ch's no-network harness: in-memory ports, a fake runtime and a fake
// evaluator, and runFixture, the test entry point that takes the synthetic
// selection/details pilot from evidence to a reviewable candidate and a final
// receipt. Every record and answer it makes is labelled synthetic: it proves
// the loop and its refusals, never that a lesson helps. Keep it for later
// Tea-ch tests that must not reach a model or the network.

import { BUDGET_CAPS } from '../../../hooks/features/teach/domain/constants/limits'
import type {
  Activation,
  Evidence,
  Experiment,
  Kind,
  LearningRecord,
  Outcome,
  Profile,
  Receipt,
  Unsealed,
} from '../../../hooks/features/teach/domain/entities/records'
import { fail } from '../../../hooks/features/teach/domain/entities/teach_error'
import type { EvaluatorGateway } from '../../../hooks/features/teach/domain/repositories/evaluator_gateway'
import type { EvidenceRepo } from '../../../hooks/features/teach/domain/repositories/evidence_repo'
import type { ProfileRegistry } from '../../../hooks/features/teach/domain/repositories/profile_registry'
import type { LearningStore } from '../../../hooks/features/teach/domain/repositories/learning_store'
import type { RunResult, RuntimeGateway } from '../../../hooks/features/teach/domain/repositories/runtime_gateway'
import type { Selection } from '../../../hooks/features/teach/domain/services/evidence_import'
import { parseRecord, seal } from '../../../hooks/features/teach/domain/services/parse'
import { changeLesson, draftLesson, saveCandidate } from '../../../hooks/features/teach/domain/usecases/lesson_library'
import { cancelExperimentUseCase } from '../../../hooks/features/teach/domain/usecases/cancel_experiment'
import { importEvidenceUseCase } from '../../../hooks/features/teach/domain/usecases/import_evidence'
import { runExperimentUseCase } from '../../../hooks/features/teach/domain/usecases/run_experiment'
import { must, REALM } from './fixtures'

const CREATED = '2026-12-16T12:00:00Z'
// The evaluator the fake gateway is, and the one runFixture's experiment pins.
export const FAKE_EVALUATOR = 'synthetic-fake-evaluator'
const SYNTHETIC = { version: 1, realm: REALM, provenance: 'synthetic', created: CREATED } as const

// The pilot in docs/tea-ch-architecture.md, "First pilot and reviewer rubric",
// imported the way a person's curated note is.
export const PILOT_OBSERVATION: Selection = {
  kind: 'observation',
  source: 'synthetic selection/details fixture',
  provenance: 'synthetic',
  text: 'Synthetic trace. Select A, its request waits. Select B, its request waits. B responds: B / Birch. A responds late: the pane shows A / Apricot while B is selected.',
}

const pilotLesson = (source: string): Unsealed<'lesson'> => ({
  ...SYNTHETIC,
  kind: 'lesson',
  id: 'lesson-selection-details',
  state: 'draft',
  role: 'review',
  trigger: 'a selection-driven details review',
  text: 'For a selection-driven details pane, verify A then B and establish that the displayed content belongs to B. Where async loading exists, check whether a stale A response can overwrite B.',
  counterexample: 'a synchronous view, or a verified guarded response',
  reviewWhen: 'selection or loading semantics change',
  sources: [source],
})

export const PILOT_BASELINE: Unsealed<'profile'> = {
  ...SYNTHETIC,
  kind: 'profile',
  id: 'profile-review-baseline',
  role: 'review',
  model: { name: 'synthetic-fake-model', digest: null, runtime: 'synthetic-fake-runtime', quantization: null },
  prompt: 'You review a change and propose the smallest verification.',
  lessons: [],
  tools: 'none',
  retrieval: 'none',
}

// Scores are the reviewer rubric's 0–10 totals for each profile's canned answer.
export type Scenario = {
  tasks: { id: string; baseline: number; candidate: number }[]
  critical: 'held' | 'regressed'
  contaminated?: true
  failEveryCall?: true
  // Stop is pressed just before this inference call, counted from 1.
  stopBeforeCall?: number
  cleanup?: 'unconfirmed'
}

const TASKS = ['late-response', 'filter-while-loading', 'guarded-control']
const scored = (pairs: [number, number][]): Scenario['tasks'] =>
  pairs.map(([baseline, candidate], i) => ({ id: TASKS[i] ?? `task-${i}`, baseline, candidate }))

export const SCENARIOS = {
  improved: { tasks: scored([[4, 8], [5, 7], [10, 10]]), critical: 'held' },
  regressed: { tasks: scored([[6, 6], [5, 3], [10, 6]]), critical: 'regressed' },
  tied: { tasks: scored([[6, 6], [5, 5], [10, 10]]), critical: 'held' },
  invalid: { tasks: scored([[4, 8], [5, 7], [10, 10]]), critical: 'held', failEveryCall: true },
  contaminated: { tasks: scored([[4, 8], [5, 7], [10, 10]]), critical: 'held', contaminated: true },
  cancelled: { tasks: scored([[4, 8], [5, 7], [10, 10]]), critical: 'held', stopBeforeCall: 3 },
} satisfies Record<string, Scenario>

// Holds records as JSON, as a disk would, and reads them back through parseRecord.
export type MemoryStore = LearningStore & { records: () => LearningRecord[] }
export const memoryStore = (): MemoryStore => {
  const saved = new Map<string, string>()
  const key = (realm: string, kind: Kind, id: string) => `${realm}/${kind}/${id}`

  const store: MemoryStore = {
    records: () => Array.from(saved.values(), raw => JSON.parse(raw) as LearningRecord),
    start: async (running, check) => {
      const result = check(store.records().filter(r => r.kind === 'profile' || r.kind === 'lesson'))
      // No await between the snapshot and the synchronous map write.
      return result.ok ? store.put(running, 'pinned') : result
    },
    put: async (record, expected) => {
      const k = key(record.realm, record.kind, record.id)
      const held = saved.get(k)
      const now = held === undefined ? null : (JSON.parse(held) as { state?: string; hash: string })
      // Immutable: only a record with a state moves, from the state it was read in, keeping its hash.
      const fresh = now === null ? expected === null : now.state === expected && now.hash === record.hash
      if (!fresh) return fail({ code: 'stale', kind: record.kind, id: record.id })
      saved.set(k, JSON.stringify(record))

      return { ok: true, value: record }
    },
    get: async (realm, kind, id) => {
      const held = saved.get(key(realm, kind, id))

      return held === undefined ? null : parseRecord(JSON.parse(held), realm, kind)
    },
  }
  return store
}

// Approvals and rollbacks beside the store that holds the profiles, one at a time as under a lock.
export const memoryRegistry = (store: MemoryStore): ProfileRegistry => {
  const saved: Activation[] = []
  let turn: Promise<unknown> = Promise.resolve()
  const history: ProfileRegistry['history'] = async (realm, role) => ({ ok: true, value: saved.filter(a => a.realm === realm && a.role === role) })

  return {
    history,
    append: (realm, role, decide) => {
      const mine = turn.then(async () => {
        const next = await decide(must(await history(realm, role)))
        if (next.ok) saved.push(next.value)

        return next
      })
      turn = mine.catch(() => null)

      return mine
    },
    profile: async (realm, hash) => {
      const found = store.records().find(r => r.kind === 'profile' && r.hash === hash)

      return found === undefined ? null : parseRecord(found, realm, 'profile')
    },
  }
}

// saved is every record it holds, for tests that count what an import stored.
export const memoryEvidence = (): EvidenceRepo & { saved: readonly Evidence[] } => {
  const saved: Evidence[] = []

  return {
    saved,
    add: async evidence => {
      const same = saved.find(e => e.realm === evidence.realm && e.hash === evidence.hash)
      if (same === undefined) saved.push(evidence)

      return { ok: true, value: same ?? evidence }
    },
    get: async (realm, id) => {
      const found = saved.find(e => e.realm === realm && e.id === id)

      return found === undefined ? null : { ok: true, value: found }
    },
  }
}

export type FakeRuntime = RuntimeGateway & { calls: string[] }

// Canned answers, labelled synthetic. A cancelled run stops every later call under its id.
export const fakeRuntime = (scenario: Scenario, beforeCall: (n: number) => Promise<unknown>): FakeRuntime => {
  const calls: string[] = []
  const cancelled = new Set<string>()

  return {
    calls,
    probe: async () => [PILOT_BASELINE.model],
    run: async (runId, profile, input): Promise<RunResult> => {
      await beforeCall(calls.length + 1)
      calls.push(profile.id)
      if (cancelled.has(runId)) return { stopped: 'cancelled' }
      if (scenario.failEveryCall === true) return { stopped: 'failed' }

      return { text: `synthetic answer from ${profile.id} to ${input}`, ms: 1 }
    },
    cancel: async runId => {
      cancelled.add(runId)

      return scenario.cleanup ?? 'stopped'
    },
  }
}

// Scores each task as a pair, in alternating order, and returns a sealed
// synthetic receipt. tamper lets a test change the reply before Tea-ch reads it.
export const fakeEvaluator = (
  scenario: Scenario,
  runtime: RuntimeGateway,
  profiles: Profile[],
  tamper: (receipt: Receipt) => unknown = r => r,
): EvaluatorGateway => ({
  origin: FAKE_EVALUATOR,
  submit: async experiment => {
    const profileOf = (hash: string): Profile => {
      const found = profiles.find(p => p.hash === hash)
      if (found === undefined) throw new Error(`fake evaluator has no profile ${hash}`)

      return found
    }
    const pairs = { improved: 0, regressed: 0, tied: 0, invalid: 0 }
    let stop: string | null = null
    let change = 0
    for (const [i, task] of scenario.tasks.entries()) {
      const sides = i % 2 === 0 ? (['baseline', 'candidate'] as const) : (['candidate', 'baseline'] as const)
      const results: RunResult[] = []
      for (const side of sides) {
        results.push(await runtime.run(experiment.id, profileOf(experiment[side]), `synthetic task ${task.id}`, experiment.budget))
      }
      const stopped = results.find(r => 'stopped' in r)
      if (stopped !== undefined && 'stopped' in stopped) {
        stop ??= stopped.stopped
        pairs.invalid += 1
        continue
      }
      const delta = task.candidate - task.baseline
      change += delta
      pairs[delta > 0 ? 'improved' : delta < 0 ? 'regressed' : 'tied'] += 1
    }
    // Contamination first, then a stopped or failed call, then the scores. Never qualified.
    const [outcome, reason]: [Outcome, string] =
      scenario.contaminated === true
        ? ['contaminated', 'synthetic: protected answers reached the run']
        : stop !== null
          ? ['invalid', `synthetic: an inference call ${stop}`]
          : scenario.critical === 'regressed' || change < 0
            ? ['regressed', 'synthetic: the candidate lost on a critical assertion or in aggregate']
            : pairs.improved === 0
              ? ['unchanged', 'synthetic: every valid pair tied']
              : ['inconclusive', 'synthetic: a synthetic run proves the loop, not the lesson']
    const receipt = must(
      seal<'receipt'>({
        ...SYNTHETIC,
        realm: experiment.realm,
        kind: 'receipt',
        id: `receipt-${experiment.id}`,
        experiment: experiment.id,
        manifest: experiment.hash,
        outcome,
        reason,
        pairs,
        critical: stop === null ? scenario.critical : 'unknown',
      }),
    )

    return tamper(receipt)
  },
  receipts: async () => [],
})

const saveTo = async (store: LearningStore, record: Parameters<LearningStore['put']>[0], expected: string | null) => {
  if (!(await store.put(record, expected)).ok) throw new Error(`harness could not save ${record.kind} ${record.id}`)
}

// The test entry point: evidence → reviewed, eligible lesson → candidate profile → pinned experiment → receipt.
export const runFixture = async (scenario: Scenario, tamper?: (receipt: Receipt) => unknown) => {
  const store = memoryStore()
  const evidence = must(await importEvidenceUseCase({ evidence: memoryEvidence(), now: () => Date.parse(CREATED) }, REALM, PILOT_OBSERVATION))
  const draft = must(await draftLesson(store, REALM, pilotLesson(evidence.id)))
  const reviewed = must(await changeLesson(store, REALM, draft, 'review'))
  const lesson = must(await changeLesson(store, REALM, reviewed, 'admit'))
  const baseline = must(seal(PILOT_BASELINE))
  await saveTo(store, baseline, null)
  const { candidate } = must(await saveCandidate(store, REALM, baseline.id, lesson.id, {
    id: 'profile-review-candidate', created: CREATED,
  }))
  const pinned: Experiment = must(
    seal<'experiment'>({
      ...SYNTHETIC,
      kind: 'experiment',
      id: 'exp-selection-details',
      state: 'pinned',
      role: 'review',
      baseline: baseline.hash,
      candidate: candidate.hash,
      evaluator: { origin: FAKE_EVALUATOR, scorer: 'reviewer-rubric', suite: 'selection-details', split: 'development', policy: null },
      seed: null,
      order: 'alternating',
      budget: { ...BUDGET_CAPS },
    }),
  )
  await saveTo(store, pinned, null)

  const stopAt = async (n: number) => {
    if (n !== scenario.stopBeforeCall) return
    const held = await store.get(REALM, 'experiment', pinned.id)
    if (held === null) throw new Error('harness lost the experiment')
    must(await cancelExperimentUseCase({ store, runtime }, must(held)))
  }
  const runtime = fakeRuntime(scenario, stopAt)
  const evaluator = fakeEvaluator(scenario, runtime, [baseline, candidate], tamper)
  const result = await runExperimentUseCase({ store, evaluator }, pinned)

  return { store, runtime, evidence, lesson, baseline, candidate, pinned, result }
}
