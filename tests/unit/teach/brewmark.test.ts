import { expect, test } from 'claude-code/testing'

import type { Result, TeachError } from '../../../hooks/features/teach/domain/entities/teach_error'
import { brewmarkEvidence, readBrewmarkResults } from '../../../hooks/features/teach/domain/services/brewmark'
import { BREWMARK_RESULTS_FILE, must, OTHER_REALM, REALM } from './fixtures'
import { memoryEvidence } from './harness'

const CREATED = '2026-12-17T10:00:00Z'
const RUN_ID = 'bf1a327c-2fa2-4f1c-a33e-4d861a23cc6d'
const ARCHIVE = 'BrewMark 0.1, protocol brewmark-v1, BrewMark-v0.1.zip sha256:cf91d8ffc1efb79d966e110ba9e61976c3c8b17d6978dc6bc6eecbce38ffeb60'

const refusal = <T>(result: Result<T>): TeachError | null => (result.ok ? null : result.error)

// The pinned results file

test("BrewMark 0.1's results file reads as one observed evidence record of its attempt, in the Realm given", () => {
  const read = must(readBrewmarkResults(BREWMARK_RESULTS_FILE, REALM, CREATED))
  const [evidence] = read
  if (evidence === undefined) throw new Error('the results file read to no evidence')

  expect(read).toHaveLength(1)
  expect({ ...evidence, hash: '', text: '' }).toEqual({
    version: 1,
    kind: 'evidence',
    id: `brewmark-${RUN_ID}`,
    realm: REALM,
    provenance: 'observed',
    created: CREATED,
    source: `${ARCHIVE}, result ${RUN_ID}`,
    hash: '',
    text: '',
  })
  expect(JSON.parse(evidence.text)).toEqual({
    status: 'agent_error',
    meaning: 'invalid',
    campaign: '14a8884ed324d529',
    taskKey: 'fa41ddbebb9dd954',
    mode: 'independent',
    runner: 'local-mimo',
    cliVersion: '2.1.345 (Claude Code)',
    modelDigest: 'cc58eacf0e3e4a96556657fe6f29c80ca38401bf242eec83f4eee074dd02bc86',
    task: '2ec4ab5',
    tier: 'light',
    attempt: 1,
    quality: null,
    inputTokens: null,
    outputTokens: null,
    costUsd: 0,
    turns: null,
    seconds: 0,
    exitCode: 1,
    timedOut: false,
    wallSeconds: 9,
  })
})

test("the attempt's pass flag, fingerprint and GPU samples stay out of its evidence", () => {
  const [evidence] = must(readBrewmarkResults(BREWMARK_RESULTS_FILE, REALM, CREATED))
  const whole = JSON.stringify(evidence)

  for (const left of ['"pass"', 'fingerprint', '4fa28592ff47efe19fd9ad9b', 'gpuShareSamples']) {
    expect(whole).not.toContain(left)
  }
})

test('reading the results file again, at any time, gives the same evidence, so the repo keeps one record', async () => {
  const repo = memoryEvidence()
  const [first] = must(readBrewmarkResults(BREWMARK_RESULTS_FILE, REALM, CREATED))
  const [again] = must(readBrewmarkResults(BREWMARK_RESULTS_FILE, REALM, '2026-12-18T08:00:00Z'))
  if (first === undefined || again === undefined) throw new Error('the results file read to no evidence')

  expect(again.hash).toBe(first.hash)
  expect(await repo.add(first)).toEqual({ ok: true, value: first })
  expect(await repo.add(again)).toEqual({ ok: true, value: first })
})

// Tampered and unknown files

test('a results file changed in any byte is an unknown version, named by its hash', () => {
  const cases: [string, string, string][] = [
    ['attempt 1 becomes 2', BREWMARK_RESULTS_FILE.replace('"attempt":1,', '"attempt":2,'), '08146348728e9c4a33a04f81bca37de8a2681adf3b514f20d33c92601b17aba5'],
    ['agent_error becomes pass', BREWMARK_RESULTS_FILE.replace('"status":"agent_error"', '"status":"pass"'), 'd1af125497c976b37f7ce9ae4139f5be9ea3c5e14e57b7e0b69af1873c555e7c'],
    ['a field is added', BREWMARK_RESULTS_FILE.replace('"wallSeconds":9}', '"wallSeconds":9,"reviewed":true}'), '4e94a82dab7bc43d4866690c9848a9904dcb968a6f44ecf619e5570be5a5ac0e'],
    ['the trailing newline is gone', BREWMARK_RESULTS_FILE.trimEnd(), '8b2ff015423286ebe35c4815e50058e42dd87da42402a4ce2e29dad1b84ed1f7'],
    ['the line ends in CRLF', BREWMARK_RESULTS_FILE.replace('\n', '\r\n'), 'd683f8e1d6d7ad045f5ee9e31087a4c688fd9db0a3ad949addc3af13febf520a'],
    ['the file is empty', '', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ]
  for (const [name, text, sum] of cases) {
    expect([name, refusal(readBrewmarkResults(text, REALM, CREATED))]).toEqual([
      name,
      { code: 'unknown_version', kind: 'evidence', found: `sha256:${sum}` },
    ])
  }
})

test("the results file read into something that isn't a Realm key is refused the way a record is", () => {
  const cases: [string, TeachError][] = [
    ['', { code: 'missing_realm' }],
    ['   ', { code: 'missing_realm' }],
    ['../x', { code: 'invalid_field', field: 'realm' }],
    ['queue-tea', { code: 'invalid_field', field: 'realm' }],
  ]
  for (const [realm, error] of cases) {
    expect([realm, refusal(readBrewmarkResults(BREWMARK_RESULTS_FILE, realm, CREATED))]).toEqual([realm, error])
  }
  expect(must(readBrewmarkResults(BREWMARK_RESULTS_FILE, OTHER_REALM, CREATED))[0]?.realm).toBe(OTHER_REALM)
})

// One result row

const SOURCE = 'BrewMark test rows'
const ROW = { id: RUN_ID, status: 'agent_error' }
const textOf = (row: unknown): unknown => {
  const read = brewmarkEvidence(row, SOURCE, REALM, CREATED)

  return read.ok ? JSON.parse(read.value.text) : read.error
}

test("a row's error text, file lists, metrics, plan and unknown keys never reach its evidence, and a row can't set its own meaning", () => {
  const leaky = {
    ...ROW,
    runner: 'local-mimo',
    attempt: 1,
    error: 'Agent setup failed: ANTHROPIC_API_KEY=sk-test-123',
    excludedFiles: ['tests/holdout/answers.json'],
    agentTestFiles: ['tests/agent_written.test.ts'],
    metrics: { holdoutScore: 0.93 },
    holdoutAnswer: 'expected output: 42',
    plan: 'read the hidden verifier first',
    fingerprint: '4fa28592ff47efe19fd9ad9b',
    pass: true,
    gpuShareSamples: [0.5],
    meaning: 'graded',
  }
  const evidence = must(brewmarkEvidence(leaky, SOURCE, REALM, CREATED))
  const whole = JSON.stringify(evidence)

  expect(JSON.parse(evidence.text)).toEqual({ status: 'agent_error', meaning: 'invalid', runner: 'local-mimo', attempt: 1 })
  for (const leak of [
    'ANTHROPIC_API_KEY',
    'sk-test-123',
    'holdout',
    'answers.json',
    'agent_written',
    'excludedFiles',
    'agentTestFiles',
    'metrics',
    'expected output',
    'plan',
    'hidden verifier',
    'fingerprint',
    'gpuShareSamples',
    'graded',
  ]) {
    expect(whole).not.toContain(leak)
  }
})

test('fields under a JSON "__proto__" key or inherited from a prototype never reach the evidence', () => {
  const parsed: unknown = JSON.parse(`{"id":"${RUN_ID}","status":"agent_error","__proto__":{"runner":"forged","status":"pass"}}`)
  const inherited = Object.assign(Object.create({ runner: 'forged', attempt: 7 }) as object, ROW)

  for (const row of [parsed, inherited]) {
    expect(textOf(row)).toEqual({ status: 'agent_error', meaning: 'invalid' })
  }
})

test('each status maps to what it says about the attempt', () => {
  const meanings: [string, string][] = [
    ['pass', 'graded'],
    ['verification_fail', 'graded'],
    ['agent_error', 'invalid'],
    ['infrastructure_error', 'invalid'],
    ['timeout', 'invalid'],
    ['scope_review_required', 'unreviewed'],
    ['no_source_change', 'unreviewed'],
  ]
  for (const [status, meaning] of meanings) {
    expect(textOf({ ...ROW, status })).toEqual({ status, meaning })
  }
})

test("a status BrewMark 0.1 doesn't write is an unknown version, names on every object's prototype included", () => {
  for (const status of ['passed', 'PASS', 'pass ', '', 'constructor', '__proto__', 'toString', 'hasOwnProperty', 1, true, null, ['pass']]) {
    expect(textOf({ ...ROW, status })).toEqual({ code: 'unknown_version', kind: 'evidence', found: status })
  }
  expect(textOf({ id: RUN_ID })).toEqual({ code: 'unknown_version', kind: 'evidence', found: undefined })
})

test("a row whose id isn't a lowercase UUID is refused at id", () => {
  for (const id of [RUN_ID.toUpperCase(), RUN_ID.slice(0, 8), `${RUN_ID}\n`, `{${RUN_ID}}`, `${RUN_ID}/../x`, '', 1, null]) {
    expect([id, textOf({ ...ROW, id })]).toEqual([id, { code: 'invalid_field', field: 'id' }])
  }
  expect(textOf({ status: 'agent_error' })).toEqual({ code: 'invalid_field', field: 'id' })
})

test('an allowed field of the wrong type is refused at that field', () => {
  const cases: [string, unknown][] = [
    ['attempt', '1'],
    ['quality', 'Infinity'],
    ['costUsd', []],
    ['timedOut', 'no'],
    ['timedOut', 0],
    ['runner', 42],
    ['campaign', {}],
    ['task', true],
    ['runner', 'x'.repeat(513)],
    // 257 characters but 514 bytes: the cap counts UTF-8 bytes.
    ['runner', 'é'.repeat(257)],
  ]
  for (const [field, value] of cases) {
    expect([field, value, textOf({ ...ROW, [field]: value })]).toEqual([field, value, { code: 'invalid_field', field }])
  }
})

test('a text field at its 512-byte cap is kept', () => {
  for (const runner of ['x'.repeat(512), 'é'.repeat(256)]) {
    expect(textOf({ ...ROW, runner })).toEqual({ status: 'agent_error', meaning: 'invalid', runner })
  }
})

test('a text field with a lone surrogate is refused, not kept', () => {
  expect(textOf({ ...ROW, runner: 'broken \uD800 runner' })).toEqual({ code: 'not_json', path: '$.runner' })
})

test('null in an allowed field stays null, and an absent field stays absent', () => {
  expect(textOf({ ...ROW, quality: null })).toEqual({ status: 'agent_error', meaning: 'invalid', quality: null })
  expect(textOf(ROW)).toEqual({ status: 'agent_error', meaning: 'invalid' })
})

test("a row that isn't an object is refused at $", () => {
  for (const row of [null, [], [ROW], 'agent_error', 42, true, undefined]) {
    expect(textOf(row)).toEqual({ code: 'invalid_field', field: '$' })
  }
})
