import { expect, test } from 'claude-code/testing'

import { HELPER_POLICIES, isQuickRoute, namesHelper, routeHelpers, spawnDecision } from '../../../../hooks/shared/records/domain/services/helper_policy'
import { defaultHelpers, HELPER_IDS } from '../../../../hooks/shared/records/domain/services/helpers'
import { addRun, emptyUsage, helperRunOf } from '../../../../hooks/shared/records/domain/services/helper_usage'
import type { HelperId, TestProfile } from '../../../../types'

const ALL: HelperId[] = ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-cide']
const task = (on: HelperId[], testProfile?: TestProfile) => ({ helpers: { on, ran: [], reminded: false }, ...(testProfile === undefined ? {} : { testProfile }) })

test('every helper has an invocation policy: the five quest helpers are automatic, Tea-Concile is manual', () => {
  expect(Object.keys(HELPER_POLICIES).sort()).toEqual([...HELPER_IDS].sort())
  expect(HELPER_IDS.filter(id => HELPER_POLICIES[id] === 'automatic').sort()).toEqual([...ALL].sort())
  expect(HELPER_POLICIES['tea-concile']).toBe('manual')
})

test('a new quest has every quest helper on, and never Tea-Concile', () => {
  expect(defaultHelpers()).toEqual({ on: ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-cide'], ran: [], reminded: false })
})

test('a Notes reorder at Quick runs no helper: Claude makes the change, checks it and proposes the commit itself', () => {
  const route = routeHelpers(task(ALL, { id: 'quick', by: 'tea-dd', reason: 'Notes moves to fourth' }))

  expect(route).toEqual({ run: [], skipped: ALL })
})

test('a Standard change skips the design and the commits, and keeps the taste-test, the tests and the docs', () => {
  expect(routeHelpers(task(ALL, { id: 'standard', by: 'tea-dd', reason: 'a filter inside one feature' }))).toEqual({ run: ['chai-pter', 'tea-dd', 'tea-cide'], skipped: ['commit-chai-n', 'mocha-mockup'] })
})

test('a release designs and tastes nothing new, and keeps the tests, the docs and the commits', () => {
  expect(routeHelpers(task(ALL, { id: 'release', by: 'rohan' }))).toEqual({ run: ['commit-chai-n', 'chai-pter', 'tea-dd'], skipped: ['mocha-mockup', 'tea-cide'] })
})

test('before a profile, and at Deep and Critical, whatever is on runs', () => {
  expect(routeHelpers(task(ALL))).toEqual({ run: ALL, skipped: [] })
  for (const id of ['deep', 'critical'] as const) {
    expect(routeHelpers(task(ALL, { id, by: 'rohan' }))).toEqual({ run: ALL, skipped: [] })
  }
})

test('a helper that is off is neither run nor skipped', () => {
  expect(routeHelpers(task(['tea-dd'], { id: 'quick', by: 'rohan' }))).toEqual({ run: [], skipped: ['tea-dd'] })
  expect(routeHelpers(task([], { id: 'quick', by: 'rohan' }))).toEqual({ run: [], skipped: [] })
})

test('the Quick route follows the profile, whoever picked it', () => {
  expect(isQuickRoute(task(ALL, { id: 'quick', by: 'rohan' }))).toBe(true)
  expect(isQuickRoute(task(ALL, { id: 'standard', by: 'tea-dd', reason: 'x' }))).toBe(false)
  expect(isQuickRoute(task(ALL))).toBe(false)
})

test('Rohan names a helper by its name, its id or its @-mention, in any case', () => {
  for (const typed of ['have Mocha Mockup sketch it first', 'run mocha-mockup', 'ask @queue-tea:mocha-mockup', 'MOCHA MOCKUP please', 'mochamockup']) {
    expect(namesHelper(typed, 'mocha-mockup')).toBe(true)
  }
  expect(namesHelper('get Tea-DD on it', 'tea-dd')).toBe(true)
  expect(namesHelper('tea dd, write the tests', 'tea-dd')).toBe(true)
  expect(namesHelper('let Chai-pter fix the docs', 'chai-pter')).toBe(true)
  expect(namesHelper('Commit Chai-n can split it', 'commit-chai-n')).toBe(true)
})

test('words that only share a part of the name, or nothing at all, name no helper', () => {
  expect(namesHelper('', 'tea-dd')).toBe(false)
  expect(namesHelper('add a chapter to the docs', 'chai-pter')).toBe(false)
  expect(namesHelper('a mocha latte and a mockup', 'mocha-mockup')).toBe(false)
  expect(namesHelper('commit this, then make tea', 'commit-chai-n')).toBe(false)
  expect(namesHelper('add the tea cup', 'tea-dd')).toBe(false)
})

// The pattern has no word edges, so words that read as a name count as one.
test('near-words that read as a name count as naming it: "commit chain" names Commit Chai-n', () => {
  expect(namesHelper('fix the commit chain view', 'commit-chai-n')).toBe(true)
  expect(namesHelper('mocha mockups for the board', 'mocha-mockup')).toBe(true)
  expect(namesHelper("don't run Tea-DD this time", 'tea-dd')).toBe(true)
})

const deep = { id: 'deep', by: 'tea-dd', reason: 'a new tool' } as const

test('before a profile is picked only Tea-DD starts, since it picks one; the others wait to be classified', () => {
  expect(spawnDecision(task(ALL), 'tea-dd', '')).toBe('run')
  for (const id of ['mocha-mockup', 'chai-pter', 'commit-chai-n'] as const) expect(spawnDecision(task(ALL), id, '')).toBe('classify')
})

test('once a profile is picked the route decides: a helper it skips is refused for the profile', () => {
  const at = (id: 'quick' | 'standard' | 'deep' | 'critical' | 'release') => ALL.map(helper => [helper, spawnDecision(task(ALL, { id, by: 'rohan' }), helper, '')])

  expect(at('quick')).toEqual(ALL.map(helper => [helper, 'profile']))
  expect(at('standard')).toEqual([['commit-chai-n', 'profile'], ['mocha-mockup', 'profile'], ['chai-pter', 'run'], ['tea-dd', 'run'], ['tea-cide', 'run']])
  expect(at('release')).toEqual([['commit-chai-n', 'run'], ['mocha-mockup', 'profile'], ['chai-pter', 'run'], ['tea-dd', 'run'], ['tea-cide', 'profile']])
  expect(at('deep')).toEqual(ALL.map(helper => [helper, 'run']))
  expect(at('critical')).toEqual(ALL.map(helper => [helper, 'run']))
})

test('a helper Rohan turned off is refused at every profile, Tea-DD before a profile too', () => {
  expect(spawnDecision(task(['tea-dd'], deep), 'chai-pter', '')).toBe('off')
  expect(spawnDecision(task(['chai-pter']), 'tea-dd', '')).toBe('off')
  expect(spawnDecision(task([], { id: 'quick', by: 'rohan' }), 'mocha-mockup', '')).toBe('off')
})

test('a helper Rohan names in his last message runs, whatever its chip and the route say', () => {
  expect(spawnDecision(task([], deep), 'chai-pter', 'have Chai-pter update the docs')).toBe('run')
  expect(spawnDecision(task(ALL, { id: 'quick', by: 'rohan' }), 'mocha-mockup', 'show me a Mocha Mockup first')).toBe('run')
  expect(spawnDecision(task(ALL), 'commit-chai-n', 'commit-chai-n, split it')).toBe('run')
  expect(spawnDecision(task(ALL), 'commit-chai-n', 'have Tea-DD test it')).toBe('classify')
})

test("Tea-cide tastes the screens at Standard and up, and is skipped at Quick and Release unless Rohan names it", () => {
  for (const id of ['standard', 'deep', 'critical'] as const) expect(spawnDecision(task(ALL, { id, by: 'rohan' }), 'tea-cide', '')).toBe('run')
  for (const id of ['quick', 'release'] as const) expect(spawnDecision(task(ALL, { id, by: 'rohan' }), 'tea-cide', '')).toBe('profile')
  expect(spawnDecision(task(ALL, { id: 'quick', by: 'rohan' }), 'tea-cide', 'have Tea-cide look at it')).toBe('run')
  expect(spawnDecision(task(['tea-dd'], deep), 'tea-cide', '')).toBe('off')
})

test("Tea-Concile is never the quest's to decide: it always starts", () => {
  expect(spawnDecision(task([]), 'tea-concile', '')).toBe('run')
  expect(spawnDecision(task(ALL, { id: 'quick', by: 'rohan' }), 'tea-concile', '')).toBe('run')
  expect(spawnDecision(task(ALL, deep), 'tea-concile', '', true)).toBe('run')
})

test('a helper still working on the quest is refused a second run, before its chip or the route are asked', () => {
  expect(spawnDecision(task(ALL, deep), 'tea-dd', '', true)).toBe('running')
  expect(spawnDecision(task(ALL), 'tea-dd', '', true)).toBe('running')
  expect(spawnDecision(task([], deep), 'chai-pter', '', true)).toBe('running')
  expect(spawnDecision(task(ALL, { id: 'quick', by: 'rohan' }), 'mocha-mockup', '', true)).toBe('running')
  expect(spawnDecision(task(ALL, deep), 'tea-dd', '')).toBe('run')
})

test('a helper Rohan names starts though a run of it is still working', () => {
  expect(spawnDecision(task(ALL, deep), 'tea-dd', 'have Tea-DD run the e2e too', true)).toBe('run')
})

test("a finished run keeps Claude Code's own duration and tokens", () => {
  expect(helperRunOf({ result: { status: 'completed', totalDurationMs: 41_000, totalTokens: 18_200 } }, 43_000)).toEqual({ outcome: 'done', ms: 41_000, tokens: 18_200 })
  expect(helperRunOf({ result: { usage: { input_tokens: 900, output_tokens: 100 } } }, 5_000)).toEqual({ outcome: 'done', ms: 5_000, tokens: 1_000 })
})

test('a run whose answer has no usage keeps the measured time and marks the tokens unknown', () => {
  expect(helperRunOf({ result: 'All 12 tests pass.' }, 7_000)).toEqual({ outcome: 'done', ms: 7_000, tokens: null })
  expect(helperRunOf({ result: { usage: { input_tokens: 900 } } }, 7_000)).toEqual({ outcome: 'done', ms: 7_000, tokens: null })
  expect(helperRunOf(undefined, Number.NaN)).toEqual({ outcome: 'done', ms: null, tokens: null })
})

test('an error or a refusal is a failed run; a background launch has no time or tokens yet', () => {
  expect(helperRunOf({ isError: true, result: 'Agent type not found' }, 300)).toEqual({ outcome: 'failed', ms: 300, tokens: null })
  expect(helperRunOf({ deny: 'no' }, 0)).toEqual({ outcome: 'failed', ms: 0, tokens: null })
  expect(helperRunOf({ result: { status: 'async_launched', agentId: 'a1' } }, 50)).toEqual({ outcome: 'background', ms: null, tokens: null })
})

test('totals add only what was known, and count how many runs it came from', () => {
  let usage = addRun(undefined, 'tea-dd', { outcome: 'done', ms: 1_000.4, tokens: 500 })
  usage = addRun(usage, 'tea-dd', { outcome: 'background', ms: null, tokens: null })
  usage = addRun(usage, 'tea-dd', { outcome: 'failed', ms: 200, tokens: null })
  usage = addRun(usage, 'chai-pter', { outcome: 'done', ms: 3_000, tokens: 1_200 })

  expect(usage).toEqual({
    'tea-dd': { runs: 3, failed: 1, timed: 2, ms: 1_200, counted: 1, tokens: 500 },
    'chai-pter': { runs: 1, failed: 0, timed: 1, ms: 3_000, counted: 1, tokens: 1_200 },
  })
  expect(emptyUsage()).toEqual({ runs: 0, failed: 0, timed: 0, ms: 0, counted: 0, tokens: 0 })
})
