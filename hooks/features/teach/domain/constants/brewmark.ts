// BrewMark 0.1's results file, brewmark-results.jsonl: one JSON row per
// attempt. docs/tea-ch-architecture.md, "BrewMark evidence and receipts (TCH-07)".

// The results files Tea-ch reads, by the SHA-256 of their bytes, with the
// source each one's evidence names. Any other file is an unknown version.
// shortcut: one pin per reviewed file; replace with a protected evaluator's versioned receipts (TCH-13).
export const BREWMARK_RESULTS: Readonly<Record<string, string>> = {
  'sha256:dfa9f4ff05092ac7e421525c00070fed05a793a673e5a8e2a92fbc9f4dc1e3ab':
    'BrewMark 0.1, protocol brewmark-v1, BrewMark-v0.1.zip sha256:cf91d8ffc1efb79d966e110ba9e61976c3c8b17d6978dc6bc6eecbce38ffeb60',
}

// What a status says about the attempt. Only a graded one reached the
// verifier; an invalid one is runner or setup trouble, and an unreviewed one
// waits for a person. Neither of those says anything about the model's work.
export const BREWMARK_STATUS: Readonly<Record<string, 'graded' | 'invalid' | 'unreviewed'>> = {
  pass: 'graded',
  verification_fail: 'graded',
  agent_error: 'invalid',
  infrastructure_error: 'invalid',
  timeout: 'invalid',
  scope_review_required: 'unreviewed',
  no_source_change: 'unreviewed',
}

// The only fields an attempt brings into Tea-ch, by type. Everything else in a
// row (error text, file lists, GPU samples) and every other archive file (logs,
// review packets, patches, verifier output, plans) stays out of Tea-ch's evidence.
export const BREWMARK_FIELDS = {
  text: ['campaign', 'taskKey', 'mode', 'runner', 'cliVersion', 'modelDigest', 'task', 'tier'],
  number: ['attempt', 'quality', 'inputTokens', 'outputTokens', 'turns', 'costUsd', 'seconds', 'wallSeconds', 'exitCode'],
  flag: ['timedOut'],
} as const

export const BREWMARK_RUN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
