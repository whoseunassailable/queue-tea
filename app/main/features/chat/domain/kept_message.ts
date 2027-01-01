import { isHelperId } from '../../../../../hooks/shared/records/domain/services/helpers'
import { PRIORITY_ORDER } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import { isDay, isWallTime } from '../../../../shared/calendar'
import { CHAT_HELPERS } from '../../../../shared/chat'
import type { CardState, ChatAction, ChatCard, ChatJob, ChatMessage, NoteLine, QuestLine } from '../../../../shared/chat'

// A message as it was kept on this computer. A part that can't be read is left
// out and the words stay, so one odd card never takes the talk with it, and
// nothing is carried out that isn't an action the chat knows.

type Loose = Record<string, unknown>
const loose = (value: unknown): Loose => (typeof value === 'object' && value !== null ? (value as Loose) : {})
const isText = (value: unknown): value is string => typeof value === 'string'
const isMaybe = (value: unknown, test: (one: unknown) => boolean): boolean => value === undefined || test(value)
const isOrNull = (value: unknown, test: (one: unknown) => boolean): boolean => value === null || test(value)
const areTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText)
const isPriority = (value: unknown): boolean => (PRIORITY_ORDER as readonly unknown[]).includes(value)
const STATES: readonly CardState[] = ['waiting', 'doing', 'done', 'partly', 'failed', 'dropped']

const isNewQuest = (value: unknown): boolean => {
  const v = loose(value)

  return isText(v.title) && isOrNull(v.description, isText) && isPriority(v.priority) && areTexts(v.criteria)
}
// Each step waits only for steps before it, so a plan can't wait for itself.
const isStep = (value: unknown, at: number): boolean => {
  const v = loose(value)
  const isPlace = (one: unknown): boolean => Number.isInteger(one) && (one as number) >= 0 && (one as number) < at

  return isNewQuest(value) && isOrNull(v.points, one => typeof one === 'number' && one > 0) && Array.isArray(v.waitsFor) && v.waitsFor.every(isPlace) && areTexts(v.after) && (v.afterTitles === undefined || areTexts(v.afterTitles))
}
const isWhen = (value: unknown): boolean => {
  const v = loose(value)

  return v.kind === 'allDay' ? isDay(v.startDay) && isDay(v.endDay) : v.kind === 'timed' && isWallTime(v.start) && isWallTime(v.end) && isText(v.zone)
}
const isEvent = (value: unknown): boolean => isText(loose(value).title) && isWhen(loose(value).when) && isOrNull(loose(value).place, isText) && isOrNull(loose(value).notes, isText)
const KNOWN: Record<ChatAction['kind'], (v: Loose) => boolean> = {
  start: v => areTexts(v.questIds) && isMaybe(v.thenAsk, one => typeof one === 'boolean'),
  putBack: v => areTexts(v.questIds),
  priority: v => isText(v.questId) && isPriority(v.to),
  add: v => isText(v.title) && isOrNull(v.description, isText) && isMaybe(v.priority, isPriority) && isMaybe(v.criteria, areTexts),
  addMany: v => Array.isArray(v.quests) && v.quests.every(isNewQuest),
  edit: v => isText(v.questId) && isMaybe(v.title, isText) && isMaybe(v.description, isText) && isMaybe(v.criteria, areTexts) && isMaybe(v.priority, isPriority) && isMaybe(v.due, isDay) && isMaybe(v.waitsFor, areTexts),
  plan: v => isText(v.title) && isOrNull(v.goal, isText) && isOrNull(v.sagaId, isText) && Array.isArray(v.steps) && v.steps.every(isStep),
  note: v => isText(v.title) && isText(v.body) && isText(v.folder),
  noteAdd: v => isText(v.noteId) && isText(v.title) && isText(v.text),
  event: v => isEvent(v.event),
  tell: v => isText(v.questId) && isText(v.words),
  remember: v => isText(v.text),
  send: v => isHelperId(v.helper) && isText(v.order) && isMaybe(v.folder, isText),
}
const isAction = (value: unknown): value is ChatAction => {
  const v = loose(value)

  return isText(v.kind) && Object.hasOwn(KNOWN, v.kind) && KNOWN[v.kind as ChatAction['kind']](v)
}
const isCard = (value: unknown): value is ChatCard => {
  const v = loose(value)

  return isText(v.id) && isText(v.title) && areTexts(v.lines) && isMaybe(v.note, isText) && STATES.includes(v.state as CardState) && isOrNull(v.outcome, isText) && isAction(v.action)
}
const isJob = (value: unknown): value is ChatJob => {
  const v = loose(value)
  const isStep = (one: unknown): boolean => isText(loose(one).kind) && isOrNull(loose(one).target, isText)

  return isText(v.order) && ['done', 'failed', 'stopped'].includes(String(v.status)) && [v.steps, v.started, v.finished].every(one => typeof one === 'number') && Array.isArray(v.did) && v.did.every(isStep) && areTexts(v.changed) && typeof v.canGoOn === 'boolean' && isText(v.folder)
}
const areQuests = (value: unknown): value is QuestLine[] => Array.isArray(value) && value.every(one => {
  const v = loose(one)

  return isText(v.id) && isText(v.title) && ['ready', 'waiting', 'running', 'done'].includes(String(v.state)) && isOrNull(v.note, isText)
})
const areNotes = (value: unknown): value is NoteLine[] => Array.isArray(value) && value.every(one => isText(loose(one).id) && isText(loose(one).title))
const isSpeaker = (value: unknown): boolean => (CHAT_HELPERS as readonly unknown[]).includes(value)

export const keptMessage = (value: unknown): ChatMessage | null => {
  const v = loose(value)
  if (!isText(v.id) || typeof v.at !== 'number' || !isText(v.text) || !(v.from === 'you' || isSpeaker(v.from))) return null

  return {
    id: v.id, at: v.at, from: v.from as ChatMessage['from'], to: isSpeaker(v.to) ? (v.to as ChatMessage['to']) : null, text: v.text,
    ...(areQuests(v.quests) ? { quests: v.quests } : {}),
    ...(areTexts(v.files) ? { files: v.files } : {}),
    ...(areNotes(v.notes) ? { notes: v.notes } : {}),
    ...(areTexts(v.choices) ? { choices: v.choices } : {}),
    ...(isText(v.open) ? { open: v.open } : {}),
    ...(isCard(v.card) ? { card: v.card } : {}),
    ...(v.isFailed === true ? { isFailed: true as const } : {}),
    ...(isJob(v.job) ? { job: v.job } : {}),
    ...(isText(v.by) ? { by: v.by } : {}),
  }
}
