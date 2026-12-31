// What Tea-ch may keep of a finished quest, for how long, and how often it is
// sorted: docs/tea-ch-architecture.md, "Learning from finished quests (TCH-23)".
export const OUTCOMES = {
  days: 90,
  most: 200,
  // A day's sorting stops here, and the rest waits for the next day.
  sortMs: 60_000,
  // How often the app looks whether today's sorting is still to do.
  lookMs: 15 * 60_000,
} as const

export const RESULTS = ['checks-passed', 'checks-failed', 'no-checks'] as const

// Why a quest is worth a look, the worst first. A quest is listed under one only.
export const REASONS = ['checks-failed', 'helper-failed', 'left-undone', 'harder'] as const
