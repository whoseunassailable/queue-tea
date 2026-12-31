import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, it } from 'vitest'

import { EVIDENCE_ID_PREFIX } from '../../../../../hooks/features/teach/domain/constants/evidence_text'
import { METHOD, POLICY_FLOOR } from '../../../../../hooks/features/teach/domain/constants/qualification'
import type { Budget, TeachRecord, Unsealed } from '../../../../../hooks/features/teach/domain/entities/records'
import { buildRetrieval } from '../../../../../hooks/features/teach/domain/services/candidate'
import { recordHash } from '../../../../../hooks/features/teach/domain/services/canonical'
import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { changeLesson, draftLesson, saveCandidate } from '../../../../../hooks/features/teach/domain/usecases/lesson_library'
import { reviewExperimentUseCase } from '../../../../../hooks/features/teach/domain/usecases/review_experiment'
import { must } from '../../../../../tests/unit/teach/fixtures'
import { createLogger } from '../../../core/logger'
import { flushFile, nodeHost } from '../../../core/node_host'
import { academyText, idOf } from '../domain/academy_file'
import { startExaminer } from './examiner'
import { ollama } from './ollama'
import { orchestrate } from './orchestrate'
import { openTeachStore } from './teach_store'

// A real comparison with an installed model. It is skipped unless
// QUEUE_TEA_PILOT names a plan, and needs a separate Ollama on port 11435 with
// its cloud off: docs/tea-ch-pilot.md says how to start one and what a plan holds.
type Plan = {
  run: string
  // Left out, the lesson is compared with none. 'picking' compares it in every prompt with it only where it fits.
  compares?: 'picking'
  realm: string
  realmName: string
  role: string
  model: string
  // The baseline's whole prompt; the lesson and the question follow it.
  prompt: string
  evidence: { source: string; file: string }
  lesson: Pick<Unsealed<'lesson'>, 'form' | 'trigger' | 'text' | 'counterexample' | 'reviewWhen'>
  target: string[]
  seed: number
  examiner: { command: string; args: string[]; folder: string }
  budget: Omit<Budget, 'calls'>
}
const planFile = process.env.QUEUE_TEA_PILOT
const HOURS = 3_600_000

it.skipIf(planFile === undefined)('runs the plan against a real model', async () => {
  const plan = JSON.parse(await readFile(planFile!, 'utf8')) as Plan
  const home = process.env.QUEUE_TEA_PILOT_OUT!
  await mkdir(home, { recursive: true })
  const log = createLogger('dev', line => process.stdout.write(`${line}\n`))
  const d = { host: nodeHost(log, async () => ({ exitCode: 1, stdout: '', stderr: 'no browser here' })), home, now: Date.now, log, flush: flushFile }
  const store = openTeachStore(d, plan.realm)
  const { learning } = store
  const examiner = await startExaminer(plan.examiner.command, plan.examiner.args, plan.examiner.folder)
  try {
    const { realm, role } = plan
    const pin = (await ollama.isolated.probe()).find(m => m.name === plan.model)
    if (pin === undefined) throw new Error(`${plan.model} is not installed`)
    const envelope = { version: 1, realm, provenance: 'observed', created: new Date(d.now()).toISOString() } as const

    const words = { ...envelope, kind: 'evidence', source: plan.evidence.source, text: (await readFile(plan.evidence.file, 'utf8')).replaceAll('\r\n', '\n') } as const
    const evidence = must(await store.evidence.add(must(seal<'evidence'>({ ...words, id: idOf(EVIDENCE_ID_PREFIX, must(recordHash(words))) }))))
    const draft = must(await draftLesson(learning, realm, { ...envelope, version: plan.lesson.form === undefined ? 1 : 2, kind: 'lesson', id: 'lesson-1-r1', state: 'draft', role, ...plan.lesson, sources: [evidence.id] }))
    const lesson = must(await changeLesson(learning, realm, must(await changeLesson(learning, realm, draft, 'review')), 'admit'))
    const baseline = must(await learning.put(must(seal<'profile'>({ ...envelope, kind: 'profile', id: `${plan.run}-original`, role, model: pin, prompt: plan.prompt, lessons: [], tools: 'none', retrieval: 'none' })), null))
    const { candidate } = must(await saveCandidate(learning, realm, baseline.id, lesson.id, { id: `${plan.run}-lesson`, created: envelope.created }))
    const picks = plan.compares === 'picking' ? must(await learning.put(must(buildRetrieval(realm, candidate, { id: `${plan.run}-picks`, created: envelope.created })), null)) : null
    const [before, after] = picks === null ? [baseline, candidate] : [candidate, picks]
    // Rohan's own limits, locked with everything else before the first question.
    const policy = must(await learning.put(must(seal<'policy'>({ ...envelope, kind: 'policy', id: `${plan.run}-policy`, method: METHOD, target: plan.target, ...POLICY_FLOOR, seed: plan.seed })), null))
    const { origin, scorer, suite, split, tasks } = examiner
    const pinned = must(await learning.put(must(seal<'experiment'>({
      ...envelope, kind: 'experiment', id: plan.run, state: 'pinned', role, baseline: before.hash, candidate: after.hash,
      evaluator: { origin, scorer, suite, split, policy: policy.hash }, seed: String(plan.seed), order: 'alternating', budget: { ...plan.budget, calls: tasks.length * 2 },
    })), null))
    log.debug(`pinned ${pinned.hash}: ${tasks.length} questions, lesson ${lesson.hash}`)

    const receipt = await orchestrate(d, pinned, { mode: 'exam', examiner, policy, confirmIdle: async () => true }, {
      onProgress: ({ task, arm, calls }) => { if (calls % 10 === 0) log.debug(`question ${task + 1} of ${tasks.length}, ${arm}`) },
    })
    const review = must(await reviewExperimentUseCase(learning, realm, {
      experiment: pinned.id, policy: policy.id, baseline: before.id, candidate: after.id, lessons: [lesson.id], receipt: pinned.id, scores: receipt.outcome === 'invalid' ? null : pinned.id,
    }))
    const kinds = await Promise.all((['evidence', 'lesson', 'profile', 'policy', 'experiment', 'receipt', 'scores'] as const).map(async kind => (await store.list(kind)).records as TeachRecord[]))
    await writeFile(join(home, 'academy.json'), academyText({ realm, name: plan.realmName, exported: new Date(d.now()).toISOString(), damaged: 0, reasons: {} }, kinds.flat()))
    await writeFile(join(home, 'review.json'), `${JSON.stringify({ receipt, review }, null, 2)}\n`)
    log.debug(JSON.stringify({ outcome: review.outcome, blockers: review.blockers, verdict: review.verdict, costs: review.costs }))
    expect(receipt.pairs.improved + receipt.pairs.regressed + receipt.pairs.tied + receipt.pairs.invalid).toBe(tasks.length)
  } finally {
    await examiner.close()
  }
}, 5 * HOURS)
