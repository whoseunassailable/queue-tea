import { randomBytes } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { CloudBrain } from '../../../../shared/chat'
import { CHAT_TEXT } from '../domain/chat_text'

// A mind that isn't on this computer, asked through the program the person is
// signed in to. It has no tools of its own: it asks Queue-tea for what it wants
// to read, as a model on this computer does.
export const CLOUD_TALK = { minutes: 8, promptChars: 60_000 } as const
// onText gets all of the words so far. onHeard is its first sign of life.
export type CloudAsk = { system: string; prompt: string; signal: AbortSignal; onText: (text: string) => void; onHeard: () => void }
export type CloudTalk = (ask: CloudAsk) => Promise<string>

// Why no answer came, where the person can do something about it.
export type CloudWhy = 'missing' | 'signedOut' | 'limit' | 'failed'
export class CloudProblem extends Error {
  constructor(readonly why: CloudWhy, detail: string) {
    super(detail)
    this.name = 'CloudProblem'
  }
}
// When a limit ends, as the program words it: "resets 9:30am (America/Chicago)".
export const limitEnd = (detail: string): string | null => /\bresets? (?:at |on )?([\w:, ]{2,30}?)(?=\s*(?:\(|[.·\n]|$))/i.exec(detail)?.[1]?.trim() ?? null
export const isLimit = (detail: string): boolean => /\b(?:usage|rate|session|weekly)[ _-]?limit|hit your (?:[\w-]+ ){0,3}limit|limit reached|out of (?:credits|usage)/i.test(detail)

// What the person reads when no answer came.
export const cloudSays = (brain: CloudBrain, err: unknown): string => {
  const why = err instanceof CloudProblem ? err.why : 'failed'
  const until = err instanceof CloudProblem && why === 'limit' ? limitEnd(err.message) : null

  return until === null ? CHAT_TEXT.cloud[brain][why] : CHAT_TEXT.limitUntil(brain === 'claude' ? 'Claude' : 'ChatGPT', until)
}

// Runs the program in a folder of Queue-tea's: in the project's own it would
// run the hooks a project brings along, or read a file that holds keys. Who it
// is goes through a file, since Windows ends a command line at 32,767
// characters.
export const withRole = async <T>(home: string, name: string, system: string, work: (cwd: string, file: string) => Promise<T>): Promise<T> => {
  const cwd = join(home, '.queue-tea/chat', name)
  const file = `${randomBytes(6).toString('hex')}.md`
  await mkdir(cwd, { recursive: true })
  await writeFile(join(cwd, file), system)
  try {
    return await work(cwd, file)
  } finally {
    await rm(join(cwd, file), { force: true })
  }
}
