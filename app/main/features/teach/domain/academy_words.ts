import type { Blocker } from '../../../../../hooks/features/teach/domain/services/review'
import type { Cause } from '../../../../../hooks/features/teach/domain/services/diagnosis'

// Every sentence the Academy says, in one place, so a refusal from main reads
// the same as the reason shown under the button.

export const CAUSE_WORDS: Record<Cause, string> = {
  'resource-runtime': 'The model or its runtime failed',
  'benchmark-defect': 'The task itself was broken',
  'ambiguous-requirement': 'The requirement was unclear',
  'missing-context': 'It was missing context',
  'missed-workflow-step': 'It skipped a step',
  'tool-misuse': 'It misused a tool',
  'missing-knowledge': 'It was missing knowledge',
  'model-limitation': "It's beyond what this model can do",
}

export const CHECK_WORDS: Record<Cause | 'verification', string> = {
  'resource-runtime': 'Run it again and see whether the model or its runtime fails.',
  'benchmark-defect': 'Check the task has a right answer and tests for it.',
  'ambiguous-requirement': 'Ask someone else what the requirement means.',
  'missing-context': 'Give it the missing context and try once more.',
  'missed-workflow-step': 'Try once more with the step written out.',
  'tool-misuse': 'Read the tool calls for a wrong one.',
  'missing-knowledge': 'Give it the fact it lacked and try once more.',
  'model-limitation': 'Try the same task with a stronger model.',
  verification: 'Have someone or something other than the model check the result.',
}

export const BLOCKER_WORDS: Record<Blocker, string> = {
  synthetic: "it's a practice result",
  'not-finished': "the comparison didn't finish",
  'evaluator-not-protected': "its evaluator doesn't keep the answers protected",
  'model-unknown': "the exact model isn't known",
  'seed-unknown': "the run's seed isn't known",
  'no-policy': 'no qualification policy was locked before it ran',
  'policy-too-loose': 'its policy is looser than the limits you set',
  'no-scores': "it has no scores to check",
  'too-many-calls': 'it needs more model calls than a run may make',
  'over-budget': 'it went over its time or token limits',
  'cost-unknown': "its time and tokens weren't all reported",
  'receipt-disagrees': "its receipt doesn't match its scores",
  'not-qualified': "it didn't qualify",
}

export const SAYS = {
  switched: (realm: string) => `You switched realms, so nothing changed. Try again in ${realm}.`,
  changed: "This changed since you opened it. It's been reloaded; look again and retry.",
  gone: "That isn't in this Academy any more, so nothing changed.",
  busyStore: 'Another Queue-tea window is saving to this Academy. Try again in a moment.',
  doneUnread: 'It was done, but the Academy couldn\'t be read again. Try again in a moment; the log says why.',
  diskFull: "This computer's disk is full, so it may not have been saved. Make room, then look again.",
  exportFull: "There isn't enough room there for the export, so nothing was saved.",
  inARun: "It's part of the running comparison. Stop it first.",
  damaged: "A record this needs is damaged, so nothing changed. The log says which.",
  badValue: "That isn't something the Academy can use, so nothing changed.",

  full: 'The Academy is full. Delete old evidence to make room.',
  practiceAdded: 'The practice example is already in the list.',
  notDone: 'Only finished quests can be imported.',
  imported: 'This quest is already imported.',
  keepOne: 'Keep at least one field.',
  tooBig: 'This is too long to import. Leave out a field.',

  unknownCause: 'The cause is unknown. Run the check above first.',
  setAside: "Set-aside evidence can't teach a lesson.",
  notALesson: (cause: string) => `A lesson can't fix this cause: ${cause.charAt(0).toLowerCase()}${cause.slice(1)}.`,
  hasDraft: "There's already a draft from this evidence.",
  hasRedraft: "There's already a draft from this lesson.",

  notDraft: 'Only a draft can be changed. Make a new draft from this lesson.',
  locked: 'The lesson is locked while it runs.',
  inUseReject: 'This lesson is in use. Roll back first.',
  retired: "Tea-ch won't use this lesson.",
  draftsOnly: 'This is still a draft. Edit it instead.',

  reviewFirst: 'Mark the lesson reviewed first.',
  sourceGone: 'Evidence behind this lesson was deleted. Draft a new lesson from other evidence.',
  alreadyInUse: 'This lesson is already in use.',
  noEvaluator: "Real comparisons need BrewMark, which can't be connected yet. Practice comparisons still work.",
  running: (realm: string) => `Tea-ch is already comparing in ${realm}. One comparison runs at a time.`,
  elsewhere: 'Tea-ch is comparing in another Queue-tea window. One comparison runs at a time.',
  cleanupFirst: "Check the interrupted run's cleanup first.",
  whyAgain: 'Reason is required.',
  whyLong: 'Keep the reason under 500 characters.',
  ended: 'That comparison has already ended.',
  notOurs: "Queue-tea can't tell which comparison was interrupted, so it left everything as it is. The log says more.",
  stillRunning: 'The model is still running. Quit Ollama, then check again.',

  practiceResult: "Practice results can't be approved.",
  receiptAside: "BrewMark's receipt was set aside, so this result can't be approved.",
  evidenceGone: 'Evidence behind this result was deleted, so it no longer counts.',
  profileMoved: 'The profile in use changed since this ran. Run it again against the current one.',
  original: 'Reviews already use the original profile.',

  never: 'It never started.',
  left: "Interrupted: Queue-tea closed while it ran. No other comparison can start until its cleanup is checked.",
  runningNow: 'Comparing now.',
  noReceipt: "Didn't count: its result was never saved.",
  stopped: (pair: number, of: number) => `You stopped it at pair ${pair} of ${of}. Its record is kept, and it won't start again on its own.`,
  interrupted: (pair: number, of: number) => `Interrupted at pair ${pair} of ${of}. Its record is kept, and it won't start again on its own.`,
  qualified: 'Qualified: the lesson helped on enough independent tasks, and broke nothing that must hold.',
  worse: (count: number) => `Worse: the lesson made ${count} ${count === 1 ? 'result' : 'results'} worse.`,
  worseCritical: 'Worse: it broke a must-keep check.',
  unchanged: 'No change: every result came out the same.',
  practice: 'Practice runs use canned answers, so they show the steps work, not that the lesson helps.',
  inconclusive: 'Inconclusive: too few independent task families to tell.',
  invalid: "Didn't count: a result couldn't be checked.",
  contaminated: "Can't count: protected answers reached the run. It needs a fresh set of protected tasks.",
} as const
