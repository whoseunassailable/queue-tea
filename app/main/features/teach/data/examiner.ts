import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

import { BUDGET_CAPS, ID_PATTERN, MAX_PAIRS } from '../../../../../hooks/features/teach/domain/constants/limits'
import type { Row } from '../../../../../hooks/features/teach/domain/entities/records'

export type ExamTask = Pick<Row, 'task' | 'family' | 'template' | 'critical'> & { text: string }

// A program outside Tea-ch that sets the questions and marks the answers. It
// keeps the right answers to itself, and isn't told which profile wrote one.
export type Examiner = {
  origin: string
  scorer: string
  suite: string
  split: string
  tasks: ExamTask[]
  // null: it can't say, so the pair has no score.
  mark: (task: string, output: string) => Promise<boolean | null>
  close: () => Promise<void>
}

const MARK_MS = 60_000
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isName = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && Buffer.byteLength(v) <= 512
const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v)

const paperOf = (line: string): Omit<Examiner, 'mark' | 'close'> => {
  const paper: unknown = JSON.parse(line)
  if (!isObject(paper) || !['origin', 'scorer', 'suite', 'split'].every(key => isName(paper[key])) || !Array.isArray(paper.tasks) || paper.tasks.length < 1 || paper.tasks.length > MAX_PAIRS) {
    throw new Error('The examiner sent no usable paper')
  }
  const tasks = paper.tasks.map((t: unknown): ExamTask => {
    if (!isObject(t) || !isId(t.task) || !isId(t.family) || !isId(t.template) || typeof t.critical !== 'boolean' ||
      typeof t.text !== 'string' || t.text.trim() === '' || Buffer.byteLength(t.text) > BUDGET_CAPS.inputBytes) throw new Error('The examiner sent an unusable question')

    return { task: t.task, family: t.family, template: t.template, critical: t.critical, text: t.text }
  })
  if (new Set(tasks.map(t => t.task)).size !== tasks.length) throw new Error('The examiner sent a question twice')

  return { origin: paper.origin as string, scorer: paper.scorer as string, suite: paper.suite as string, split: paper.split as string, tasks }
}

// Starts the program and reads its paper. Both sides speak one JSON object a
// line: the paper first, then { task, output } in and { task, pass } back. The
// program gets no more of this computer's environment than Windows and Python
// need to start. Anything it says that doesn't fit ends the exam.
export const startExaminer = async (command: string, args: readonly string[], cwd: string): Promise<Examiner> => {
  const child = spawn(command, args, {
    cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
    env: { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, PATH: process.platform === 'win32' ? undefined : '/usr/bin:/bin' },
  })
  let said = ''
  child.stderr.setEncoding('utf8').on('data', (text: string) => { said = (said + text).slice(-2_000) })
  // Written to after it has gone, the pipe reports it here; the read below says why.
  child.stdin.on('error', () => undefined)
  const gone = new Promise<never>((_, reject) => {
    child.once('error', err => reject(new Error(`The examiner didn't start: ${err.message}`)))
    child.once('close', code => reject(new Error(`The examiner stopped (${code}): ${said.trim()}`)))
  })
  gone.catch(() => undefined)
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const next = async (): Promise<string> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The examiner took too long')), MARK_MS) })
    try {
      const line = await Promise.race([lines.next(), gone, late])

      return line.done === true ? await gone : line.value
    } finally {
      clearTimeout(timer)
    }
  }
  const close = async () => {
    if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return
    const ended = once(child, 'close')
    child.kill()
    await ended
  }
  try {
    return {
      ...paperOf(await next()),
      mark: async (task, output) => {
        child.stdin.write(`${JSON.stringify({ task, output })}\n`)
        const reply: unknown = JSON.parse(await next())
        if (!isObject(reply) || reply.task !== task || !(reply.pass === null || typeof reply.pass === 'boolean')) throw new Error('The examiner answered something else')

        return reply.pass
      },
      close,
    }
  } catch (err) {
    await close()
    throw err
  }
}
