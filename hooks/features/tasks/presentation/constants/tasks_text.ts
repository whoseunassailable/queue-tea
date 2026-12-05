import type { GitMode, HelperId, HelperNote, HelperReportsById, HelperVerdict, TaskStep, TestProfile, TestProfileId } from '../../../../../types'
import { WORK_ORDER } from '../../../../shared/records/domain/services/helper_reports'
import { MAX_ROUNDS } from '../../../../shared/records/domain/services/taste_test'
import type { Recommendation } from '../../../../shared/records/domain/services/helper_reports'
import type { CriteriaGroup } from '../../../../shared/backlog/domain/services/families'
import { TEST_PROFILE_LIMITS } from '../../../../shared/records/domain/services/test_profile'

// Claude's brief names what the realm's Git mode lets it do.
const GIT_LINE: Record<GitMode, string> = {
  manual: 'Never commit or push: Rohan does.',
  assisted: 'Never commit or push: Rohan does. When work is ready to commit, propose it with propose_commit, and he commits it from Branches in the Queue-tea app.',
}

export const TASK_LINE = (title: string, mode: GitMode, hasCriteria = false): string =>
  hasCriteria
    ? `The current Queue-tea task is "${title}". When a reply of yours has finished what it asked, check the work against each acceptance criterion below, then call task_looks_done with whether each is met and what shows it. Code written doesn't meet a criterion; a check that passed, or what you saw, does. ${GIT_LINE[mode]}`
    : `The current Queue-tea task is "${title}". When a reply of yours has finished what it asked, call task_looks_done. ${GIT_LINE[mode]}`

// The criteria pinned in the brief, numbered straight through every set in
// the order task_looks_done takes them, so a compacted conversation keeps them.
export const CRITERIA_LINES = (sets: readonly CriteriaGroup[]): string[] => {
  let n = 0

  return [
    'Acceptance criteria, in the order task_looks_done takes them:',
    ...sets.flatMap(set => [...(set.parent === null ? [] : [`Under "${set.parent.title}":`]), ...set.lines.map(line => `${++n}. ${line}`)]),
  ]
}

export const DONE_TOOL = {
  description:
    "Call when your reply has finished what the current Queue-tea task asked. If the task has acceptance criteria, give criteria: one entry per criterion, in the brief's order. Writing the code doesn't meet one. If the brief lists helper recommendations, give recommendations too: one entry each, in order. Rohan is then asked in the Queue-tea menu whether it is done for now; a call that leaves a criterion or a recommendation out is turned back.",
  checked: 'Optional. One line on what you checked before calling, such as the tests you ran and what they showed. Shown to Rohan beside the question.',
  criteria: "One entry per acceptance criterion, in the brief's order.",
  met: 'True only if you checked it.',
  evidence: 'What shows it (the check and its result, or what you saw), or why it is not met.',
  recommendations: "One entry per helper recommendation the brief lists, in its order. Leave it out when the brief lists none; a call that leaves one out is turned back.",
  implemented: 'True only if the change carries it out.',
  verdict: 'What shows it was carried out, or why it was not.',
} as const

// The done question turned back: the criteria, numbered, and what is missing.
export const CRITERIA_REFUSED = (lines: readonly string[], given: number, missing: readonly number[]): string =>
  [
    `Rohan was not asked. Give one entry for each of these ${lines.length} criteria, in order, with met and evidence:`,
    ...lines.map((line, i) => `${i + 1}. ${line}`),
    ...(missing.length === 0 ? [] : [`Missing or without evidence: ${missing.join(', ')}.`]),
    ...(given > lines.length ? [`You gave ${given} entries for ${lines.length}; the criteria may have changed.`] : []),
  ].join('\n')

// What Rohan reads beside the question: how many are met, and why the first
// unmet ones aren't, short enough to leave room for Claude's own line.
export const CRITERIA_SUMMARY = (total: number, unmet: readonly { n: number; why: string }[]): string => {
  const head = `Criteria: ${total - unmet.length} of ${total} met.`
  if (unmet.length === 0) return head
  const shown = unmet.slice(0, 2).map(u => `${u.n} (${u.why.length > 60 ? `${u.why.slice(0, 59)}…` : u.why})`)

  return `${head} Not met: ${shown.join('; ')}${unmet.length > 2 ? `; +${unmet.length - 2} more` : ''}.`
}

export const HELPER_NAMES: Record<HelperId, string> = {
  'commit-chai-n': 'Commit Chai-n',
  'mocha-mockup': 'Mocha Mockup',
  'chai-pter': 'Chai-pter',
  'tea-dd': 'Tea-DD',
  'tea-concile': 'Tea-Concile',
  'tea-cide': 'Tea-cide',
}

// In work order.
export const HELPER_LINES: readonly (readonly [HelperId, string])[] = [
  ['mocha-mockup', 'Before writing code, work out the design with Mocha Mockup (`queue-tea:mocha-mockup`).'],
  [
    'tea-cide',
    "If the quest changes what a screen shows, have Tea-cide (`queue-tea:tea-cide`) taste-test the design before Tea-DD verifies: first Mocha Mockup's mockups, before you write code, when Mocha Mockup ran; then the built screens, from screenshots you take of each changed screen at 1440 and 900 px wide into the folder below, and, for a screen with a list and details beside it, one more after picking an item and scrolling the list to its end. Fix each finding it leaves on your list and take new screenshots for the next round, until none is left or after 3 rounds; then Tea-DD verifies. If verifying changes a screen, give Tea-cide one more round. Skip it when no screen changes.",
  ],
  ['tea-dd', 'Have Tea-DD (`queue-tea:tea-dd`) write and run the tests for each feature or fix, at the test profile the change needs.'],
  ['chai-pter', 'When behaviour changes, have Chai-pter (`queue-tea:chai-pter`) update the docs.'],
  [
    'commit-chai-n',
    'Once the acceptance criteria are met and the tests pass, have Commit Chai-n (`queue-tea:commit-chai-n`) prepare the commits, before calling task_looks_done.',
  ],
]

// "A", "A and B", "A, B and C".
export const joinNames = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

// Before a profile is picked: the classify step, so a Quick change sheds the
// helpers it doesn't need before any of them starts.
export const CLASSIFY_LINE =
  'First classify the change: pick its test profile (set_test_profile says which is which) and record it before you design or write code, so only the helpers it needs run.'

// A Quick change's route: classify, implement, Quick checks, review.
export const QUICK_LINE = (skipped: readonly string[]): string =>
  [
    "This is a Quick change: implement it, run the Quick checks yourself (the type check, and the changed files' own tests or a look at the screen, as the project's CLAUDE.md names them), then review.",
    ...(skipped.length === 0 ? [] : [`${joinNames(skipped)} ${skipped.length === 1 ? 'is' : 'are'} on but not needed for it, so skip ${skipped.length === 1 ? 'it' : 'them'}.`]),
    'If a doc names what you changed, such as a label or an order, fix that line too. If the change reaches further, record a higher profile and the other helpers come back.',
  ].join(' ')

export const PROFILE_NAMES: Record<TestProfileId, string> = {
  quick: 'Quick',
  standard: 'Standard',
  deep: 'Deep',
  critical: 'Critical',
  release: 'Release',
}

// The brief's line once a profile is set.
export const PROFILE_LINE = (profile: TestProfile): string =>
  profile.by === 'rohan'
    ? `Test profile: ${PROFILE_NAMES[profile.id]}, chosen by Rohan. Tea-DD keeps to it.`
    : `Test profile: ${PROFILE_NAMES[profile.id]}, chosen by Tea-DD: ${profile.reason}`

export const PROFILE_TOOL = {
  name: 'set_test_profile',
  description:
    "Record the test profile for the current Queue-tea task before running its checks: quick, standard, deep, critical or release, with the reason. Quick: only how it looks, its text or its order. Standard: logic inside one feature. Deep: a new shared piece, tool or API, a stored field old data must still read, or more than one feature. Critical: git, merges, branches, saving or locking stored data, installing and updating. Release: publishing a version. When you can't tell, take the one above. Rohan sees it on the quest, and it sets which helpers run. Call it again to move up when the change reaches further than you thought. If Rohan chose the profile, his choice stands and nothing changes.",
  profile: 'The profile: quick, standard, deep, critical or release.',
  reason: `Why, in one line Rohan can read, at most ${TEST_PROFILE_LIMITS.reason} characters: what the change reaches.`,
} as const

// What the tool answers. Claude reads it.
export const PROFILE_TEXT = {
  saved: (id: TestProfileId, skipped: readonly string[] = []) =>
    `Recorded ${PROFILE_NAMES[id]} on the quest. Run the checks it asks for.${skipped.length === 0 ? '' : ` ${joinNames(skipped)} ${skipped.length === 1 ? 'is' : 'are'} not needed at ${PROFILE_NAMES[id]}: skip ${skipped.length === 1 ? 'it' : 'them'}${id === 'quick' ? ' and run the Quick checks yourself' : ''}.`}`,
  rohans: (id: TestProfileId) => `Rohan chose ${PROFILE_NAMES[id]} for this quest, so it stands. Run its checks; say in your report if you think it should differ.`,
  noTask: 'No Queue-tea task is current in this folder, so no profile was recorded.',
  notCurrent: 'That task is no longer current, so the profile was not recorded.',
  unreadable: "Queue-tea can't read this realm's record, so the profile was not recorded. The Queue-tea menu says why.",
  failed: 'Recording the profile failed. Go on with its checks and name the profile in your report.',
  errand: 'This is a /brew or /tea errand, outside the task, so no profile was recorded.',
  problems: {
    profile: 'Give the profile as one of quick, standard, deep, critical or release.',
    reason: `Give the reason in one line, not empty and at most ${TEST_PROFILE_LIMITS.reason} characters.`,
  },
} as const

// What each helper owns, and what it leaves to the others, so no two do the
// same work. Its prompt carries the line.
export const HELPER_PARTS: Record<HelperId, string> = {
  'mocha-mockup': 'Decide the design before code: the options, the shapes, the states and the checks. Leave the tests to Tea-DD, the docs to Chai-pter and the commits to Commit Chai-n.',
  'tea-dd': "Write and run the tests at the quest's test profile, and pick the profile when none is set. Leave the design to Mocha Mockup, the docs to Chai-pter and the commits to Commit Chai-n.",
  'chai-pter': 'Make the docs match the changed code. Leave the code and its tests alone.',
  'commit-chai-n': 'Split the finished work into commits and write their messages, for Rohan to commit. Change no files.',
  'tea-concile': 'Reconcile the merge and leave every choice between two legitimate sides to Rohan.',
  'tea-cide': "Taste-test the design as the people who will use it: Mocha Mockup's mockups before code, then the built screens. Say what is wrong, why it matters and what should change. Change nothing: Claude fixes, Tea-DD tests after you, Rohan decides.",
}

const VERDICT = (v: HelperVerdict | undefined): string =>
  v === undefined ? '' : v.implemented ? ' (carried out)' : ` (not carried out: ${v.evidence})`

const DECIDED: Record<NonNullable<HelperNote['decision']>['choice'], string> = {
  fix: 'Rohan: fix it here',
  child: 'Rohan: filed as its own quest',
  later: 'Rohan: later',
  skip: 'Rohan: not doing it',
  again: 'Rohan: look again',
}

const NOTE_LINE = (note: HelperNote): string =>
  `- ${note.kind === 'recommendation' ? 'Recommends' : 'Found'}${note.severity === undefined ? '' : ` (${note.severity})`}: ${note.text}${note.isFixed === true ? ' (fixed)' : note.isFixed === false ? ' (still there)' : ''}${note.decision === undefined ? '' : ` (${DECIDED[note.decision.choice]})`}${VERDICT(note.verdict)}`

// The section Queue-tea adds to a helper's prompt: its part, the quest, and
// what the helpers so far reported, so it builds on them instead of redoing them.
export const HELPER_CONTEXT = (c: {
  helper: HelperId
  title: string
  description: string | null
  criteria: readonly string[]
  profile: TestProfile | undefined
  reports: HelperReportsById | undefined
  taste?: { round: number; folder: string } | undefined
}): string => {
  // Tea-cide keeps fresh eyes: it sees Mocha Mockup's intended design and its
  // own last round, never the other helpers' reports.
  const sees = (id: HelperId) => c.helper !== 'tea-cide' || id === 'mocha-mockup' || id === 'tea-cide'
  const reported = WORK_ORDER.filter(sees).flatMap(id => {
    const r = c.reports?.[id]
    if (r === undefined) return []
    const own = id === c.helper ? ' (your last run)' : ''

    return r.state === 'unread' ? [`${HELPER_NAMES[id]}${own}: its report had no findings block.`] : [`${HELPER_NAMES[id]}${own}:`, ...(r.notes.length === 0 ? ['- Nothing to flag.'] : r.notes.map(NOTE_LINE))]
  })
  const description = c.description === null || c.description.trim() === '' ? [] : [c.description.trim().length > CONTEXT_LIMITS.description ? `${c.description.trim().slice(0, CONTEXT_LIMITS.description - 1)}…` : c.description.trim()]

  return [
    '## From Queue-tea',
    `You are working on the quest "${c.title}". Your part: ${HELPER_PARTS[c.helper]}`,
    ...description,
    ...(c.criteria.length === 0 ? [] : ['Acceptance criteria:', ...c.criteria.map((line, i) => `${i + 1}. ${line}`)]),
    c.profile === undefined ? 'Test profile: not picked yet.' : `Test profile: ${PROFILE_NAMES[c.profile.id]}${c.profile.by === 'rohan' ? ', chosen by Rohan' : `: ${c.profile.reason}`}`,
    ...(reported.length === 0 ? [] : ["What the helpers reported so far on this quest. Build on it; don't redo it:", ...reported]),
    ...(c.taste === undefined ? [] : [TASTE_LINE(c.taste.round, c.taste.folder)]),
    'End your report with the queue-tea-findings block your instructions describe.',
  ].join('\n')
}

export const CONTEXT_LIMITS = { description: 1_500 } as const

// Which taste-test this run is, for Tea-cide's context.
export const TASTE_LINE = (round: number, folder: string): string =>
  round === 0
    ? "This is the taste-test of Mocha Mockup's mockups, before any code: judge the intended design from its report and the mockup files it names."
    : `This is round ${round} of ${MAX_ROUNDS} of the taste-test of the built screens. The screenshots are in ${folder}: read every image there, at 1440 and 900 px.${round > 1 ? ' First report each finding of your last round again, word for word, with "fixed": true when the screenshots show it fixed or "fixed": false when it is still there; then add what is new.' : ''}`

// The brief's line saying where the screenshots of Tea-cide's next round go.
export const SHOTS_LINE = (round: number, folder: string): string =>
  round === 0
    ? `Tea-cide's next taste-test is of the mockups. Screenshots of the built screens go in ${folder.replace(/round-0$/, 'round-1')}.`
    : `Screenshots for Tea-cide's round ${round} go in ${folder}.`

// What Claude reads when a helper's start is refused.
export const SPAWN_DENIED: Record<'running' | 'off' | 'classify' | 'profile', (name: string, profile: string) => string> = {
  running: name => `${name} didn't start: a ${name} run is still working on this quest, and its report comes back here when it ends, after a /clear too. Wait for it, or send it a message to change its work.`,
  classify: name => `${name} didn't start: classify the change first. Record its test profile with set_test_profile (or have Tea-DD pick it), then only the helpers it needs run.`,
  off: name => `${name} didn't start: Rohan turned it off for this quest. Go on without it; if he names it in a message, it runs.`,
  profile: (name, profile) => `${name} didn't start: it isn't needed at ${profile}. Go on without it. If the change reaches further, record a higher profile; if Rohan names it in a message, it runs.`,
}

// The brief's list of what the helpers recommend, numbered in the order
// task_looks_done takes them.
export const RECOMMENDATION_LINES = (recs: readonly Recommendation[]): string[] =>
  recs.length === 0
    ? []
    : [
        'Helper recommendations, in the order task_looks_done takes them: for each, whether it was carried out and what shows it, or why not.',
        ...recs.map((r, i) => `${i + 1}. ${HELPER_NAMES[r.helper]}: ${r.text}`),
      ]

export const RECOMMENDATIONS_REFUSED = (recs: readonly Recommendation[], given: number, missing: readonly number[]): string =>
  [
    `Rohan was not asked. Give recommendations: one entry for each of these ${recs.length} helper recommendations, in order, with implemented and evidence:`,
    ...recs.map((r, i) => `${i + 1}. ${HELPER_NAMES[r.helper]}: ${r.text}`),
    ...(missing.length === 0 ? [] : [`Missing or without evidence: ${missing.join(', ')}.`]),
    ...(given > recs.length ? [`You gave ${given} entries for ${recs.length}; a helper may have reported again.`] : []),
  ].join('\n')

// Beside the done question: how many recommendations were carried out, and
// why the first ones that weren't.
export const RECOMMENDATIONS_SUMMARY = (verdicts: readonly { implemented: boolean; evidence: string }[]): string => {
  const not = verdicts.flatMap((v, i) => (v.implemented ? [] : [{ n: i + 1, why: v.evidence }]))
  const head = `Recommendations: ${verdicts.length - not.length} of ${verdicts.length} carried out.`
  if (not.length === 0) return head
  const shown = not.slice(0, 2).map(u => `${u.n} (${u.why.length > 60 ? `${u.why.slice(0, 59)}…` : u.why})`)

  return `${head} Not: ${shown.join('; ')}${not.length > 2 ? `; +${not.length - 2} more` : ''}.`
}

export const ASKED = 'Rohan is asked in the Queue-tea menu whether the task is done for now.'

export const REMIND = (name: string): string =>
  `${name} is on for this task and hasn't run yet. Run it, then call task_looks_done again. If it failed or can't run here, say why in checked when you call again.`

export const DIDNT_RUN = (name: string): string => `${name} is on and didn't run.`

export const ERRAND_RUNNING = 'This turn is a /brew or /tea errand, outside the task, so Rohan is not asked.'
export const MENU_OPENED = 'Queue-tea menu opened.'
export const DONE_ASKED = 'Asked in the Queue-tea menu.'
export const DONE_NONE = 'No Queue-tea task is in progress.'
export const STEEP_USAGE = (command: string): string => `Write the task after the command: /${command} <message>`
export const STEEP_PICK = 'Pick its priority in the band above the prompt.'

export const SAVING_CHECKPOINT = 'Saving a checkpoint…'
export const CODEX_TIME_LOST = "Couldn't read Codex's log, so this task's time on Codex wasn't added."
export const CHECKPOINT_FAILED = "Couldn't save a checkpoint, so Start will begin from what was saved before."
export const BACK_IN_BACKLOG = (title: string): string => `Back in the backlog: ${title}`
export const BLOCKED = (title: string): string => `Blocked: ${title}`
export const WRONG_BRANCH = (on: string | null, expected: string | null): string => `You're on ${on ?? 'a detached HEAD'}; this task is on ${expected}.`

// The step the task in progress is on, as one line: what is running now, or,
// between steps, the last one and how it ended.
const STEP_DOING: Record<TaskStep['kind'], string> = {
  read: 'reading',
  edit: 'editing',
  write: 'writing',
  command: 'running',
  test: 'running checks',
  branchCreated: 'creating branch',
  branchSwitched: 'switching to branch',
}
const STEP_DONE: Record<TaskStep['kind'], string> = {
  read: 'read',
  edit: 'edited',
  write: 'wrote',
  command: 'ran',
  test: 'ran checks',
  branchCreated: 'created branch',
  branchSwitched: 'switched to branch',
}

export const STEP_LINE = (step: TaskStep): string =>
  step.status === 'running'
    ? `Now: ${STEP_DOING[step.kind]} · ${step.subject}`
    : `Last step: ${STEP_DONE[step.kind]} · ${step.subject}${step.status === 'succeeded' ? '' : ` · ${step.status}`}`
