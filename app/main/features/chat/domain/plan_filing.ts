import type { Task } from '../../../../../types'
import { parentsRefusal } from '../../../../../hooks/shared/backlog/domain/services/families'
import { wouldLoop } from '../../../../../hooks/shared/backlog/domain/services/ranking'
import { newTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import type { ChatAction } from '../../../../shared/chat'

// What an agreed card does to a realm's quests and notes. Pure: the record
// changes under its lock, whole or not at all.

type Plan = Omit<Extract<ChatAction, { kind: 'plan' }>, 'kind'>
export type Filed = { kind: 'filed'; tasks: Task[]; saga: string } | { kind: 'refused'; why: string }

const isOpen = (task: Task | undefined): task is Task => task?.state === 'queued' || task?.state === 'current'

export const filedPlan = (tasks: readonly Task[], { title, goal, sagaId, steps }: Plan, { now, newId }: { now: string; newId: () => string }): Filed => {
  const made = (text: string, priority: Task['priority'], parentIds: string[]): Task => newTask({ title: text, priority, difficulty: 'medium', messages: [text], now, id: newId(), parentIds })
  const saga = sagaId === null ? { ...made(title, steps[0]?.priority ?? 'mid', []), description: goal } : null
  const under = saga?.id ?? (sagaId as string)
  const all = saga === null ? [...tasks] : [...tasks, saga]
  const parent = all.find(task => task.id === under)
  const ids: string[] = []
  const quests = steps.map((step): Task => {
    const quest = made(step.title, step.priority, [under])
    ids.push(quest.id)

    return {
      ...quest, description: step.description, criteria: step.criteria, ...(step.points === null ? {} : { points: step.points }),
      blockedBy: [...step.waitsFor.flatMap(at => ids[at] ?? []), ...step.after.filter(id => id !== under && isOpen(tasks.find(task => task.id === id)))],
    }
  })
  const refused = quests.map(quest => parentsRefusal(all, quest.id, [under])).find(why => why !== null)
  if (!isOpen(parent) || (refused !== undefined && refused !== null)) return { kind: 'refused', why: refused ?? '' }

  return { kind: 'filed', tasks: [...all, ...quests], saga: parent.title }
}

// null: it would wait for itself, or for a quest that is no longer there.
export const waitingFor = (tasks: readonly Task[], id: string, on: readonly string[]): Task[] | null => {
  if (!isOpen(tasks.find(task => task.id === id))) return null
  let now = [...tasks]
  for (const one of on) {
    if (one === id || !isOpen(now.find(task => task.id === one)) || wouldLoop(now, id, one)) return null
    now = now.map(task => (task.id === id ? { ...task, blockedBy: [...new Set([...task.blockedBy, one])] } : task))
  }

  return now
}

const ITEM = /^(\s*)(?:([-*+])( \[[ xX]\])?|(\d+)([.)])) /
// More words at the end of a note, as the list it ends with is written.
export const joinedNote = (body: string, more: string): string => {
  const [old, text] = [body.trimEnd(), more.trim()]
  if (old === '') return text
  const last = ITEM.exec(old.slice(old.lastIndexOf('\n') + 1))
  const lines = text.split('\n')
  const isItems = lines.every(line => ITEM.test(line))
  if (last === null || !(isItems || (lines.length === 1 && !/^(?:#|>|```|\|)/.test(text)))) return `${old}\n\n${text}`
  const [, indent = '', bullet, box, number, dot = '.'] = last
  const mark = (i: number): string => (bullet === undefined ? `${Number(number) + 1 + i}${dot} ` : `${bullet}${box === undefined ? '' : ' [ ]'} `)

  return `${old}\n${lines.map((line, i) => `${indent}${mark(i)}${line.replace(ITEM, '')}`).join('\n')}`
}
