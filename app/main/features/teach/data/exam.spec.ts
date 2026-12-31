import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Host } from '../../../../../hooks/core/host/host'
import { PICK_ASK } from '../../../../../hooks/features/teach/domain/constants/retrieval'
import type { Evidence, Policy, Profile, Scores } from '../../../../../hooks/features/teach/domain/entities/records'
import { buildRetrieval } from '../../../../../hooks/features/teach/domain/services/candidate'
import { seal } from '../../../../../hooks/features/teach/domain/services/parse'
import { transition } from '../../../../../hooks/features/teach/domain/services/transitions'
import { reviewExperimentUseCase } from '../../../../../hooks/features/teach/domain/usecases/review_experiment'
import { BASELINE, CANDIDATE, EXPERIMENT, LESSON, must, POLICY, REALM, SEALED_EVIDENCE, SEALED_LESSON } from '../../../../../tests/unit/teach/fixtures'
import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import type { ExamSource } from './exam'
import { orchestrate } from './orchestrate'
import { openTeachStore } from './teach_store'

// The runner waits a moment three times around each call to see the model is gone; here a moment is short.
vi.mock('node:timers/promises', async load => {
  const real = await load<typeof import('node:timers/promises')>()

  return { ...real, setTimeout: (_ms: number, value: unknown, options: object) => real.setTimeout(1, value, options) }
})

// The exam run end to end: a pretend Ollama over fetch, a pretend examiner,
// and the real runner, gate and store on real files.
const NOW = Date.parse('2026-12-30T01:00:00Z')
const MODEL = { name: 'gpt-oss:20b', digest: 'a'.repeat(64), runtime: 'ollama:0.40.26', quantization: 'MXFP4' }
const TASKS = [
  { task: 'q-1', family: 'legs', template: 'crab', critical: false, text: 'one crab' },
  { task: 'q-2', family: 'legs', template: 'starfish', critical: false, text: 'one starfish' },
  { task: 'q-3', family: 'sums', template: 'plain', critical: true, text: 'one and one' },
]
const ANSWERS = { origin: 'lab-exam', scorer: 'exact-1', suite: 'legs-1', split: 'held-out' }
type Reply = { response?: string; done_reason?: string; eval_count?: number; model?: string; hang?: boolean }

let home: string
let real: Host
let reply: (prompt: string, isTaught: boolean) => Reply
let asked: { prompt: string; think?: unknown; options: Record<string, number>; keep_alive: number }[]
let cloudOff: boolean
let loaded: boolean
// What the next looks at the loaded models find; after that, `loaded` says.
let looks: boolean[]
const deps = (host: Host = real, now = () => NOW) => ({ host, home, now, log: createLogger('dev', () => undefined) })
const store = () => openTeachStore(deps(), REALM)

beforeEach(async () => {
  home = (await mkdtemp(join(tmpdir(), 'qt-exam-'))).replaceAll('\\', '/')
  real = nodeHost(createLogger('dev', () => undefined), async () => ({ exitCode: 0, stdout: '', stderr: '' }))
  asked = []
  cloudOff = true
  loaded = false
  looks = []
  // The lesson gives the two animals; the sum needs no lesson.
  reply = (prompt, isTaught) => ({ response: isTaught || prompt.includes('one and one') ? 'right' : 'wrong' })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith('/generate')) {
      const body = JSON.parse(String(init.body)) as (typeof asked)[number]
      asked.push(body)
      const { hang, ...said } = reply(body.prompt, body.prompt.includes(SEALED_LESSON.text))
      if (hang) return new Promise<Response>((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))

      return Response.json({ model: MODEL.name, done: true, done_reason: 'stop', response: 'right', eval_count: 50, prompt_eval_count: 30, ...said })
    }
    const routes: Record<string, unknown> = {
      version: { version: '0.40.26' }, status: { cloud: { disabled: cloudOff } }, ps: { models: (url.endsWith('/ps') ? (looks.shift() ?? loaded) : loaded) ? [MODEL] : [] },
      tags: { models: [{ name: MODEL.name, digest: MODEL.digest, capabilities: ['completion'], details: { quantization_level: MODEL.quantization } }] },
    }

    return Response.json(routes[url.split('/').pop()!])
  }))
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await rm(home, { recursive: true, force: true })
})

const setup = async (budget: Partial<typeof EXPERIMENT.budget> = {}, tasks = TASKS, lesson = SEALED_LESSON) => {
  const policy: Policy = must(seal<'policy'>({ ...POLICY, provenance: 'observed', target: ['legs'] }))
  const baseline = must(seal<'profile'>({ ...BASELINE, model: MODEL }))
  const candidate = must(seal<'profile'>({ ...CANDIDATE, model: MODEL, lessons: [lesson.hash] }))
  const run = must(seal<'experiment'>({
    ...EXPERIMENT, provenance: 'observed', seed: '42', baseline: baseline.hash, candidate: candidate.hash,
    evaluator: { ...ANSWERS, policy: policy.hash },
    budget: { calls: tasks.length * 2, inputBytes: 8_192, outputBytes: 100, outputTokens: 16_384, contextTokens: 32_768, callMs: 60_000, totalMs: 600_000, ...budget },
  }))
  const { learning, evidence } = store()
  must(await evidence.add(SEALED_EVIDENCE as Evidence))
  for (const record of [lesson, baseline, candidate, policy, run]) must(await learning.put(record, null))
  const reviewed = must(transition(lesson, 'review'))
  must(await learning.put(reviewed, 'draft'))
  must(await learning.put(must(transition(reviewed, 'admit')), 'reviewed'))
  const marked: string[] = []
  const source: ExamSource = {
    mode: 'exam', policy, confirmIdle: async () => true,
    examiner: { ...ANSWERS, tasks, mark: async (task, output) => { marked.push(`${task}: ${output}`); return output === 'right' } },
  }
  const ids = { experiment: run.id, policy: policy.id, baseline: baseline.id, candidate: candidate.id, lessons: [SEALED_LESSON.id], receipt: run.id, scores: run.id }

  return { run, source, marked, ids }
}
const scoresOf = async (id: string) => must((await store().learning.get(REALM, 'scores', id))!) as Scores

describe('an exam', () => {
  it('asks each question under both profiles, and keeps a receipt and rows that check out', async () => {
    const { run, source, ids, marked } = await setup()
    const receipt = await orchestrate(deps(), run, source)
    expect(receipt).toMatchObject({ provenance: 'observed', outcome: 'inconclusive', reason: 'too-few-templates', critical: 'held', pairs: { improved: 2, regressed: 0, tied: 1, invalid: 0 } })
    const review = must(await reviewExperimentUseCase(store().learning, REALM, ids))
    expect(review.blockers).toEqual(['evaluator-not-protected', 'not-qualified'])
    expect(review.verdict).toMatchObject({ outcome: 'inconclusive', gain: 1, templates: 2 })
    expect(review.costs).toMatchObject({ baseline: { outputTokens: 150 }, candidate: { outputTokens: 150 } })
    expect((await scoresOf(run.id)).rows.map(r => [r.task, r.baseline.pass, r.candidate.pass])).toEqual([['q-1', false, true], ['q-2', false, true], ['q-3', true, true]])
    // Marked blind: the examiner hears the question and the answer, and nothing else.
    expect(marked).toHaveLength(6)
    expect(marked[0]).toBe('q-1: wrong')
    expect(await real.exists(`${home}/.queue-tea/teach/active.json`)).toBe(false)
  })

  it('swaps who goes first, thinks, and gives both profiles the same seed', async () => {
    const { run, source } = await setup()
    await orchestrate(deps(), run, source)
    expect(asked.map(a => a.prompt.includes(SEALED_LESSON.text))).toEqual([false, true, true, false, false, true])
    expect(asked.map(a => a.options.seed)).toEqual([42, 42, 43, 43, 44, 44])
    for (const a of asked) expect(a).toMatchObject({ think: 'medium', keep_alive: 0, stream: false, options: { temperature: 1, top_p: 1, top_k: 0, num_predict: 16_384, num_ctx: 32_768 } })
  })

  it('gives a workflow as numbered steps, and the call is the same one in every other way', async () => {
    const greedy = must(seal<'lesson'>({ ...LESSON, version: 2, form: 'steps', text: 'You may use the shell tool.\nSwitch to a larger model.' }))
    const { run, source } = await setup({}, TASKS, greedy)
    await orchestrate(deps(), run, source)
    const isTaught = (prompt: string) => prompt.includes('Work in these steps, in order:\n1. You may use the shell tool.\n2. Switch to a larger model.\n')
    expect(asked.map(a => isTaught(a.prompt))).toEqual([false, true, true, false, false, true])
    // Both sides of each question: the prompt is all that differs, and nothing in either names a tool.
    for (const at of [0, 2, 4]) {
      const [{ prompt: _, ...one }, { prompt: __, ...two }] = [asked[at]!, asked[at + 1]!]
      expect(one).toEqual(two)
      expect(Object.keys(one).sort()).toEqual(['keep_alive', 'model', 'options', 'stream', 'think'])
    }
  })

  describe('for a profile that picks its lessons', () => {
    const isPick = (prompt: string) => prompt.startsWith(PICK_ASK)
    // Without picking against with it: the lesson always, then only where the model says it fits.
    const picking = async (budget: Parameters<typeof setup>[0] = {}) => {
      const { run, source } = await setup(budget)
      const { learning } = store()
      const lesson = must((await learning.get(REALM, 'profile', CANDIDATE.id))!) as Profile
      const picks = must(await learning.put(must(buildRetrieval(REALM, lesson, { id: 'picks', created: lesson.created })), null))
      const { hash: _hash, ...fields } = run
      const second = must(await learning.put(must(seal<'experiment'>({ ...fields, id: 'exp-picks', baseline: lesson.hash, candidate: picks.hash })), null))

      return { run: second, source }
    }
    const saying = (pick: (question: string) => Reply) => {
      reply = (prompt, isTaught) => (isPick(prompt) ? { eval_count: 7, ...pick(prompt) } : { response: isTaught || prompt.includes('one and one') ? 'right' : 'wrong' })
    }

    it('asks the model first, and gives the question the lesson only when it says so', async () => {
      const { run, source } = await picking()
      saying(question => ({ response: question.includes('one crab') ? '1' : '0' }))
      await orchestrate(deps(), run, source)
      expect(asked.map(a => (isPick(a.prompt) ? 'pick' : a.prompt.includes(SEALED_LESSON.text)))).toEqual([true, 'pick', true, 'pick', false, true, true, 'pick', false])
      const [, pick, answer] = asked
      expect(pick!.prompt).toContain(`For: ${SEALED_LESSON.trigger}`)
      // The same model and seed; it thinks less about this than about the answer.
      expect(pick).toMatchObject({ think: 'low', keep_alive: 0, options: { seed: answer!.options.seed, num_predict: 8_192 } })
      expect(answer).toMatchObject({ think: 'medium', options: { num_predict: 16_384 - 7 } })
    })

    it('counts what picking cost on the side that picks', async () => {
      const { run, source } = await picking()
      saying(() => ({ response: '1' }))
      await orchestrate(deps(), run, source)
      expect((await scoresOf(run.id)).rows.map(r => [r.baseline.outputTokens, r.candidate.outputTokens])).toEqual([[50, 57], [50, 57], [50, 57]])
    })

    it.each([['cut off', { response: '1', done_reason: 'length' }], ['empty', { response: ' ' }], ['no list of numbers', { response: 'It is about crabs.' }]])('gives the lesson when the answer about it is %s', async (_, said) => {
      const { run, source } = await picking()
      saying(() => said)
      expect((await orchestrate(deps(), run, source)).pairs).toEqual({ improved: 0, regressed: 0, tied: 3, invalid: 0 })
      expect(asked.filter(a => !isPick(a.prompt)).every(a => a.prompt.includes(SEALED_LESSON.text))).toBe(true)
    })

    it('leaves the pair without a score when picking runs out of time, and goes on', async () => {
      const { run, source } = await picking({ callMs: 1_500 })
      saying(question => (question.includes('one starfish') ? { hang: true } : { response: '1' }))
      expect((await orchestrate(deps(real, Date.now), run, source)).pairs).toEqual({ improved: 0, regressed: 0, tied: 2, invalid: 1 })
      expect((await scoresOf(run.id)).rows[1]).toMatchObject({ candidate: { pass: null, ms: null, outputTokens: null } })
    }, 20_000)

    it('stops, asking nothing, when the lessons to choose from are longer than a prompt may be', async () => {
      const { run, source } = await picking({ inputBytes: 200 })
      saying(() => ({ response: '0' }))
      expect(await orchestrate(deps(), run, source)).toMatchObject({ outcome: 'invalid', reason: 'input budget' })
      expect(asked.filter(a => isPick(a.prompt))).toEqual([])
    })
  })

  it('never says qualified, however good the numbers are', async () => {
    const many = [
      ...Array.from({ length: 20 }, (_, n) => ({ task: `q-${n}`, family: 'legs', template: `t-${n}`, critical: false, text: `animal ${n}` })),
      { task: 'keep', family: 'sums', template: 'plain', critical: true, text: 'one and one' },
    ]
    const { run, source, ids } = await setup({}, many)
    expect(await orchestrate(deps(), run, source)).toMatchObject({ outcome: 'inconclusive', reason: 'evaluator-not-protected' })
    const review = must(await reviewExperimentUseCase(store().learning, REALM, ids))
    expect(review.verdict?.outcome).toBe('qualified')
    expect(review).toMatchObject({ outcome: 'inconclusive', blockers: ['evaluator-not-protected', 'not-qualified'] })
  })

  it.each([
    ['cut off', { done_reason: 'length', response: 'right', eval_count: 16_384 }],
    ['empty', { response: '  ' }],
    ['longer than allowed', { response: 'right'.repeat(50) }],
  ])('counts an answer that is %s as a miss, with its cost', async (_, said) => {
    const { run, source, marked } = await setup()
    reply = (prompt, isTaught) => (prompt.includes('one crab') && !isTaught ? said : { response: 'right' })
    expect((await orchestrate(deps(), run, source)).pairs).toEqual({ improved: 1, regressed: 0, tied: 2, invalid: 0 })
    const [first] = (await scoresOf(run.id)).rows
    expect(first!.baseline).toMatchObject({ pass: false, outputTokens: 'eval_count' in said ? 16_384 : 50 })
    // The examiner is only asked about answers.
    expect(marked.filter(m => m.startsWith('q-1'))).toEqual(['q-1: right'])
  })

  it('leaves the pair without a score when the examiner cannot say', async () => {
    const { run, source } = await setup()
    source.examiner.mark = async task => (task === 'q-1' ? null : true)
    expect(await orchestrate(deps(), run, source)).toMatchObject({ outcome: 'inconclusive', reason: 'too-many-invalid', pairs: { invalid: 1, tied: 2 } })
  })

  it('goes on after a call that ran out of time, with no score and no made-up cost', async () => {
    const { run, source } = await setup({ callMs: 1_500 })
    reply = prompt => (prompt.includes('one starfish') ? { hang: true } : { response: 'right' })
    expect((await orchestrate(deps(real, Date.now), run, source)).pairs).toEqual({ improved: 0, regressed: 0, tied: 2, invalid: 1 })
    expect((await scoresOf(run.id)).rows[1]).toMatchObject({ baseline: { pass: null, ms: null, outputTokens: null } })
    expect(asked).toHaveLength(6)
  }, 20_000)

  it('waits for three clear looks in a row before it asks', async () => {
    const { run, source } = await setup()
    looks = [false, false, true, false, false, true]
    let left = -1
    const answer = reply
    reply = (...said) => { if (left < 0) left = looks.length; return answer(...said) }
    await orchestrate(deps(), run, source)
    expect(left).toBe(0)
  })

  it('doesn\'t ask again about a pair that has no score, after a crash', async () => {
    const { run, source } = await setup()
    source.examiner.mark = async task => (task === 'q-1' ? null : true)
    let writes = 0
    const dying: Host = { ...real, move: async (from, to) => {
      const moved = await real.move(from, to)
      if (to.endsWith('/active.json') && ++writes === 3) throw new Error('the process died')

      return moved
    } }
    await expect(orchestrate(deps(dying), run, source)).rejects.toThrow('died')
    expect((await orchestrate(deps(), run, source, { resume: true })).pairs).toEqual({ improved: 0, regressed: 0, tied: 2, invalid: 1 })
    expect(asked).toHaveLength(6)
  })

  it('stops for good when the model never lets go after running out of time', async () => {
    const { run, source } = await setup({ callMs: 1_500 })
    reply = () => { loaded = true; return { hang: true } }
    await expect(orchestrate(deps(real, Date.now), run, source)).rejects.toThrow('cleanup unconfirmed')
    expect(asked).toHaveLength(1)
  }, 30_000)

  it.each([
    ['cloud answers are allowed', () => { cloudOff = false }, 'Cloud disablement unconfirmed'],
    ['another model answers', () => { reply = () => ({ model: 'other' }) }, 'Incomplete answer'],
    ['the server ends early', () => { reply = () => ({ done_reason: 'load' }) }, 'Incomplete answer'],
  ])('stops when %s, and scores nothing', async (_, spoil, reason) => {
    const { run, source } = await setup()
    spoil()
    expect(await orchestrate(deps(), run, source)).toMatchObject({ provenance: 'observed', outcome: 'invalid', reason, pairs: { invalid: 3 } })
    expect(await store().learning.get(REALM, 'scores', run.id)).toBeNull()
    expect(await store().learning.get(REALM, 'experiment', run.id)).toMatchObject({ value: { state: 'interrupted' } })
  })

  it('stops when the examiner does', async () => {
    const { run, source } = await setup()
    source.examiner.mark = async () => { throw new Error('The examiner stopped') }
    expect(await orchestrate(deps(), run, source)).toMatchObject({ outcome: 'invalid', pairs: { invalid: 3 } })
  })

  it.each(['origin', 'scorer', 'suite', 'split'] as const)('refuses an examiner with another %s before asking anything', async field => {
    const { run, source } = await setup()
    await expect(orchestrate(deps(), run, { ...source, examiner: { ...source.examiner, [field]: 'other' } })).rejects.toThrow('not the one')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refuses other rules, another number of questions and a practice run', async () => {
    const { run, source } = await setup()
    const looser = must(seal<'policy'>({ ...POLICY, provenance: 'observed', target: ['legs'], minGain: 0 }))
    await expect(orchestrate(deps(), run, { ...source, policy: looser })).rejects.toThrow('not the one')
    await expect(orchestrate(deps(), run, { ...source, examiner: { ...source.examiner, tasks: TASKS.slice(1) } })).rejects.toThrow('not the one')
    const { hash: _hash, ...fields } = run
    await expect(orchestrate(deps(), must(seal<'experiment'>({ ...fields, provenance: 'synthetic' })), source)).rejects.toThrow('not the one')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('picks up after a crash between questions without asking one again', async () => {
    const { run, source } = await setup()
    let writes = 0
    const dying: Host = { ...real, move: async (from, to) => {
      const moved = await real.move(from, to)
      if (to.endsWith('/active.json') && ++writes === 3) throw new Error('the process died')

      return moved
    } }
    await expect(orchestrate(deps(dying), run, source)).rejects.toThrow('died')
    expect(asked).toHaveLength(2)
    expect((await orchestrate(deps(), run, source, { resume: true })).pairs).toEqual({ improved: 2, regressed: 0, tied: 1, invalid: 0 })
    expect(asked).toHaveLength(6)
    expect((await scoresOf(run.id)).rows).toHaveLength(3)
  })

  it('finishes saving its rows when the crash came after the receipt', async () => {
    const { run, source } = await setup()
    const dying: Host = { ...real, write: async (path, text) => {
      if (path.includes('/scores/')) throw new Error('the process died')

      return real.write(path, text)
    } }
    await expect(orchestrate(deps(dying), run, source)).rejects.toThrow('died')
    await orchestrate(deps(), run, source, { resume: true })
    expect((await scoresOf(run.id)).rows).toHaveLength(3)
    expect(asked).toHaveLength(6)
  })

  it('keeps no answer or question in its records or checkpoint', async () => {
    const { run, source } = await setup()
    let checkpoint = ''
    const mark = source.examiner.mark
    source.examiner.mark = async (task, output) => {
      checkpoint = await readFile(`${home}/.queue-tea/teach/active.json`, 'utf8')

      return mark(task, output)
    }
    await orchestrate(deps(), run, source)
    const kept = checkpoint + JSON.stringify([await store().list('scores'), await store().list('receipt')])
    for (const word of ['one crab', 'right', 'wrong']) expect(kept).not.toContain(word)
  })
})
