import { describe, expect, it } from 'vitest'

import type { SessionFile } from '../../../../../hooks/shared/sessions/domain/entities/session_file'
import { makeTask } from '../../tasks/api/fixtures'
import { activeOf, allowanceOf } from './mana'

const TODAY = '2026-10-28'
const NOW = Date.parse('2026-10-28T12:00:00Z')

const session = (over: Partial<SessionFile>): SessionFile =>
  ({ id: 's', projectPath: '/p/demo', recordFile: 'f', currentTaskId: null, isTurnRunning: false, cup: { mood: 'idle', line: '' }, allowance: null, options: {}, heartbeat: NOW, startedAt: NOW, ...over }) as SessionFile

describe('the quest in hand', () => {
  it("keeps the quest's messages and files, and all its time", () => {
    const task = makeTask({ id: 'a', title: 'Boss', state: 'current', priority: 'urgent', minutesByDay: { [TODAY]: 43, '2026-10-01': 7 }, effort: { understandingMessages: 1, improvingMessages: 4, filesRead: 33, filesChanged: 39, linesAdded: 0, linesRemoved: 0, filesTouched: 0 } })

    expect(activeOf(task)).toEqual({ title: 'Boss', isBoss: true, minutes: 50, understandingMessages: 1, improvingMessages: 4, filesRead: 33, filesChanged: 39 })
  })

  it('is the boss only when it is urgent', () => {
    expect(activeOf(makeTask({ id: 'a', priority: 'high' })).isBoss).toBe(false)
  })
})

describe('the allowance', () => {
  it('takes the newest live session that knows it', () => {
    const allowance = allowanceOf([session({ heartbeat: NOW - 1_000, allowance: { percent: 40, resetsAt: null } }), session({ heartbeat: NOW, allowance: { percent: 62, resetsAt: null } })], NOW)

    expect(allowance).toMatchObject({ percent: 62, isStale: false, seenAt: NOW })
  })

  it('falls back on the last one seen, and says it is old', () => {
    const allowance = allowanceOf([session({ heartbeat: NOW - 600_000, allowance: { percent: 62, resetsAt: null } })], NOW)

    expect(allowance).toMatchObject({ percent: 62, isStale: true })
  })

  it('has nothing to say when no session reported it', () => {
    expect(allowanceOf([session({ allowance: null })], NOW)).toBeNull()
  })
})
