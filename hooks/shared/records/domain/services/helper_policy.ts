import type { HelperId, Task, TestProfileId } from '../../../../../types'
import { isQuestHelperId, onlyHelpers } from './helpers'

// When a helper runs. Automatic: on for every new quest, and run when the
// quest's profile needs it. Manual: only when Rohan starts it, never from a
// quest's brief. docs/helper-policies.md says the same in prose.
export type Invocation = 'automatic' | 'manual'

export const HELPER_POLICIES: Record<HelperId, Invocation> = {
  'mocha-mockup': 'automatic',
  'tea-dd': 'automatic',
  'chai-pter': 'automatic',
  'commit-chai-n': 'automatic',
  'tea-concile': 'manual',
  'tea-cide': 'automatic',
}

// The helpers a profile has no stage for: the profile is the quest's nature.
// Quick (only how it looks, its text or its order) needs none: Claude makes
// the change, runs the Quick checks and, in an Assisted realm, proposes the
// one commit (in a Manual one Rohan commits it). Standard
// (logic in one feature) has no new shape to design and one commit to make.
// A release designs nothing new. Deep and Critical get the whole pipeline.
// Tea-cide tastes the screens at Standard and up; a Quick change is a look at
// the screen Claude takes itself, and a release changes no screen.
const SKIPPED_AT: Record<TestProfileId, readonly HelperId[]> = {
  quick: ['mocha-mockup', 'tea-cide', 'tea-dd', 'chai-pter', 'commit-chai-n'],
  standard: ['mocha-mockup', 'commit-chai-n'],
  deep: [],
  critical: [],
  release: ['mocha-mockup', 'tea-cide'],
}

// Which of the quest's helpers run, and which its profile skips. Before a
// profile is picked, everything that is on runs; the brief asks for the pick
// first, so a Quick change sheds its helpers before any of them starts.
export type HelperRoute = { run: HelperId[]; skipped: HelperId[] }

export const routeHelpers = (t: Pick<Task, 'helpers' | 'testProfile'>): HelperRoute => {
  const on = onlyHelpers(t.helpers.on)
  const skip = t.testProfile === undefined ? [] : SKIPPED_AT[t.testProfile.id]

  return { run: on.filter(id => !skip.includes(id)), skipped: on.filter(id => skip.includes(id)) }
}

export const isQuickRoute = (t: Pick<Task, 'testProfile'>): boolean => t.testProfile?.id === 'quick'

// Whether Rohan's own words name the helper, as "Mocha Mockup", "mocha-mockup"
// or "@queue-tea:mocha-mockup". Loose on purpose: "commit chain" counts, since
// a miss would turn away a helper he asked for and a false match only lets
// through a run the route would skip.
export const namesHelper = (typed: string, helper: HelperId): boolean =>
  new RegExp(helper.split('-').join('[\\s-]?'), 'i').test(typed)

// Whether a helper Claude is about to start runs. Rohan naming it in his last
// message always lets it through; one already at work on the quest keeps a
// second out; his chip turned off keeps it out; before a profile is picked
// only Tea-DD starts, since it picks one; then the route decides. Tea-Concile
// and other agents are not the quest's to decide.
export type SpawnDecision = 'run' | 'running' | 'off' | 'classify' | 'profile'

export const spawnDecision = (t: Pick<Task, 'helpers' | 'testProfile'>, helper: HelperId, typed: string, isRunning = false): SpawnDecision => {
  if (!isQuestHelperId(helper) || namesHelper(typed, helper)) return 'run'
  if (isRunning) return 'running'
  if (!t.helpers.on.includes(helper)) return 'off'
  if (t.testProfile === undefined) return helper === 'tea-dd' ? 'run' : 'classify'

  return routeHelpers(t).run.includes(helper) ? 'run' : 'profile'
}
