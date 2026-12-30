import { TEACHER_BUDGET } from '../../../../../hooks/features/teach/domain/constants/teacher'
import type { Evidence, Hash } from '../../../../../hooks/features/teach/domain/entities/records'
import { type Hypothesis, previewQuestion, readAnswer, type Teacher } from '../../../../../hooks/features/teach/domain/services/teacher'
import type { Logger } from '../../../core/logger'

// Sends one question and gives back the answer's text. It must not retry,
// call tools or fall back to another model. Any throw reads as no teacher.
export type TeacherGateway = Teacher & {
  send: (prompt: string, signal: AbortSignal) => Promise<{ text: string; tokens: number | null }>
}

// What a person is shown. Only answered holds suggestions, and none of the
// others is an error: Tea-ch's own rules never wait for a teacher.
export type Advice =
  | { status: 'answered'; hypotheses: Hypothesis[]; dropped: number; tokens: number | null }
  // off: none is set up. not-approved: a cloud teacher without a yes to exactly this question.
  | { status: 'off' | 'not-approved' | 'unusable-evidence' | 'unavailable' | 'timeout' | 'cancelled' | 'unreadable' }

export type AskDeps = { teacher: TeacherGateway | null; log: Logger; callMs?: number }

// Asks an optional teacher why something was missed. It is given no store, so
// whatever comes back can't change evidence, a lesson, a diagnosis or a policy.
export const askTeacher = async (
  { teacher, log, callMs = TEACHER_BUDGET.callMs }: AskDeps,
  evidence: readonly Evidence[],
  // The hash of the preview a person said yes to. A local teacher needs none.
  approved: Hash | null,
  cancel: AbortSignal,
): Promise<Advice> => {
  if (teacher === null) return { status: 'off' }
  const preview = previewQuestion(teacher, evidence)
  if (!preview.ok) return { status: 'unusable-evidence' }
  if (teacher.where !== 'local' && approved !== preview.value.hash) return { status: 'not-approved' }
  if (cancel.aborted) return { status: 'cancelled' }

  const stop = new AbortController()
  let end: (status: 'timeout' | 'cancelled') => void = () => {}
  // A teacher that ignores its signal is left behind rather than waited for.
  const ended = new Promise<'timeout' | 'cancelled'>(resolve => (end = resolve))
  const timer = setTimeout(() => end('timeout'), callMs)
  const onCancel = () => end('cancelled')
  cancel.addEventListener('abort', onCancel, { once: true })
  try {
    // Started inside a promise, so a teacher that throws at once is caught too.
    const reply = await Promise.race([ended, Promise.resolve().then(() => teacher.send(preview.value.prompt, stop.signal))])
    if (typeof reply === 'string') return { status: reply }
    const answer = readAnswer(reply?.text, evidence)
    if (answer === null) return { status: 'unreadable' }

    return { status: 'answered', ...answer, tokens: Number.isSafeInteger(reply.tokens) ? reply.tokens : null }
  } catch (err) {
    // Its name alone: an error's text could quote the evidence.
    log.warn(`Tea-ch's teacher didn't answer: ${err instanceof Error ? err.name : typeof err}`)

    return { status: 'unavailable' }
  } finally {
    clearTimeout(timer)
    cancel.removeEventListener('abort', onCancel)
    stop.abort()
  }
}
