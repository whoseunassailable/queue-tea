import type { Task } from '../../../../../types'
import type { SessionFile } from '../../../../../hooks/shared/sessions/domain/entities/session_file'
import { isFresh } from '../../../../../hooks/shared/sessions/domain/services/session_rules'
import { totalMinutes } from '../../../../../hooks/shared/time/domain/services/time'
import type { ManaActive, ManaAllowance } from '../../../../shared/engine_api'

// The quest in hand, with all its time and what it took so far.
export const activeOf = (task: Task): ManaActive => ({
  title: task.title,
  isBoss: task.priority === 'urgent',
  minutes: totalMinutes(task.minutesByDay),
  understandingMessages: task.effort.understandingMessages,
  improvingMessages: task.effort.improvingMessages,
  filesRead: task.effort.filesRead,
  filesChanged: task.effort.filesChanged,
})

// The newest word on the allowance: a live session's, or the last one seen.
export const allowanceOf = (sessions: SessionFile[], nowMs: number): ManaAllowance | null => {
  const newest = sessions.filter(s => s.allowance !== null).sort((a, b) => b.heartbeat - a.heartbeat)[0]
  if (newest?.allowance == null) return null

  return { ...newest.allowance, seenAt: newest.heartbeat, isStale: !isFresh(newest, nowMs) }
}
