import { CAUSES } from '../constants/diagnosis'
import { CAUSE_MEANINGS, QUOTE_MIN, TEACHER_BUDGET, TEACHER_RULES, TEACHER_TEXT_BYTES } from '../constants/teacher'
import type { Evidence, Hash } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import type { Cause } from './diagnosis'
import { sha256, utf8 } from './sha256'

// Who would be asked, and whether the evidence would leave this computer.
export type Teacher = { name: string; where: 'local' | 'cloud' }

// hash covers the teacher as well as the words, so a yes to one question is never a yes to another.
export type QuestionPreview = Teacher & { prompt: string; bytes: number; hash: Hash }

// A teacher's guess, never a finding: nothing reads one as a cause, and only a
// person can act on it.
export type Hypothesis = {
  cause: Cause
  quotes: { evidence: string; text: string }[]
  alternative: Cause
  check: { try: string; wrongIf: string }
}
// dropped counts the hypotheses the evidence didn't back.
export type TeacherAnswer = { hypotheses: Hypothesis[]; dropped: number }

// Exactly what a teacher would be sent. JSON keeps evidence inside its own
// quotes, so its words can't pass for the question's.
export const previewQuestion = ({ name, where }: Teacher, evidence: readonly Evidence[]): Result<QuestionPreview> => {
  const isOneRealm = evidence.every(e => e.realm === evidence[0]?.realm)
  if (evidence.length === 0 || !isOneRealm || new Set(evidence.map(e => e.id)).size !== evidence.length) return fail({ code: 'invalid_field', field: 'evidence' })
  const prompt = [
    ...TEACHER_RULES,
    '',
    'Causes:',
    ...CAUSES.map(c => `- ${c}: ${CAUSE_MEANINGS[c]}`),
    '',
    'Evidence:',
    JSON.stringify(evidence.map(({ id, text }) => ({ id, text }))),
  ].join('\n')
  const bytes = utf8(prompt).length
  if (bytes > TEACHER_BUDGET.inputBytes) return fail({ code: 'invalid_field', field: 'evidence' })

  return { ok: true, value: { name, where, prompt, bytes, hash: `sha256:${sha256(utf8(JSON.stringify([where, name, prompt])))}` } }
}

const isCause = (v: unknown): v is Cause => (CAUSES as readonly unknown[]).includes(v)
const isLine = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && utf8(v).length <= TEACHER_TEXT_BYTES
// An object with these keys and no others, so an answer can't carry anything along.
const isExactly = <K extends string>(v: unknown, keys: readonly K[]): v is Record<K, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(key => Object.hasOwn(v, key))
const isHypothesis = (v: unknown): v is Hypothesis =>
  isExactly(v, ['cause', 'quotes', 'alternative', 'check']) &&
  isCause(v.cause) &&
  isCause(v.alternative) &&
  isExactly(v.check, ['try', 'wrongIf']) &&
  isLine(v.check.try) &&
  isLine(v.check.wrongIf) &&
  Array.isArray(v.quotes) &&
  v.quotes.length > 0 &&
  v.quotes.length <= TEACHER_BUDGET.quotes &&
  v.quotes.every(q => isExactly(q, ['evidence', 'text']) && isLine(q.evidence) && isLine(q.text))

// Reads a teacher's answer, or null when it isn't one. A hypothesis stays only
// if every quote is in the evidence it names, word for word. That shows where
// it came from, not that it is right.
export const readAnswer = (text: unknown, evidence: readonly Evidence[]): TeacherAnswer | null => {
  if (typeof text !== 'string' || utf8(text).length > TEACHER_BUDGET.outputBytes) return null
  let answer: unknown
  try {
    answer = JSON.parse(text)
  } catch {
    return null
  }
  if (!isExactly(answer, ['hypotheses']) || !Array.isArray(answer.hypotheses)) return null
  const given: unknown[] = answer.hypotheses
  if (given.length > TEACHER_BUDGET.hypotheses || !given.every(isHypothesis)) return null
  const isBacked = (h: Hypothesis) =>
    h.alternative !== h.cause && h.quotes.every(q => q.text.trim().length >= QUOTE_MIN && evidence.some(e => e.id === q.evidence && e.text.includes(q.text)))
  const hypotheses = given.filter((h, i) => isBacked(h) && given.findIndex(other => other.cause === h.cause && isBacked(other)) === i)

  return { hypotheses, dropped: given.length - hypotheses.length }
}
