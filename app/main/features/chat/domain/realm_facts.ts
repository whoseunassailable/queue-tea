import { minutesKept } from '../../../../../hooks/shared/time/domain/services/time'
import type { ProjectRecord, Task } from '../../../../../types'
import { blockersOf, rankBacklog } from '../../../../../hooks/shared/backlog/domain/services/ranking'
import { childrenOf } from '../../../../../hooks/shared/backlog/domain/services/families'
import type { QuestLine } from '../../../../shared/chat'
import { CHAT_TEXT } from './chat_text'
import { planOf } from './ready_waiting'
import type { Plan, QueuedQuest, Why } from './ready_waiting'

// What a realm's record says, in the shapes the chat answers from.

// A saga is done through its chapters, so it isn't started itself.
const isSaga = (task: Task, tasks: Task[]): boolean => childrenOf(task, tasks).length > 0
export const questsOf = (record: Pick<ProjectRecord, 'tasks'>): Task[] => record.tasks.filter(task => task.state !== 'removed' && !isSaga(task, record.tasks))

export const planFor = (record: Pick<ProjectRecord, 'tasks' | 'playNext'>): Plan => {
  const quests = questsOf(record)
  const order = new Map(rankBacklog(record, null).map((row, i) => [row.task.id, -i]))
  const queued: QueuedQuest[] = quests.filter(task => task.state === 'queued').map(task => ({
    id: task.id,
    title: task.title,
    waitsFor: blockersOf(task, record.tasks).map(blocker => blocker.id),
    note: task.blockedReason,
    score: order.get(task.id) ?? -Infinity,
  }))
  // A saga that holds a quest back is neither queued nor running for the plan,
  // which would read as finished; its open chapters stand for it.
  const open = new Set(record.tasks.filter(task => task.state === 'queued' || task.state === 'current').map(task => task.id))
  const through = (id: string): string[] => {
    const saga = record.tasks.find(task => task.id === id)

    return saga !== undefined && isSaga(saga, record.tasks) ? childrenOf(saga, record.tasks).map(child => child.id).filter(child => open.has(child)) : [id]
  }

  return planOf(queued.map(quest => ({ ...quest, waitsFor: [...new Set(quest.waitsFor.flatMap(through))] })), quests.filter(task => task.state === 'current').map(({ id, title }) => ({ id, title })))
}

const whyText = (why: Why): string => {
  if (why.kind === 'after') return CHAT_TEXT.after(why.titles)

  return why.kind === 'note' ? why.note : CHAT_TEXT.loop
}
export const linesOf = (plan: Plan): QuestLine[] => [
  ...plan.ready.map(quest => ({ ...quest, state: 'ready' as const, note: null })),
  ...plan.waiting.map(({ id, title, why }) => ({ id, title, state: 'waiting' as const, note: whyText(why) })),
]

// What was worked on in these days, the most time first, and what was finished.
export const workedOn = (record: Pick<ProjectRecord, 'tasks'>, days: readonly string[]): { id: string; title: string; minutes: number; isDone: boolean }[] =>
  questsOf(record)
    .map(task => ({ id: task.id, title: task.title, minutes: days.reduce((sum, day) => sum + minutesKept(task.minutesByDay[day]), 0), isDone: task.finished !== null && days.includes(task.finished.slice(0, 10)) }))
    .filter(row => row.minutes >= 1 || row.isDone)
    .sort((a, b) => b.minutes - a.minutes)
