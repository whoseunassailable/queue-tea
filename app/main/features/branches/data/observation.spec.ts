import { beforeEach, expect, it, vi } from 'vitest'

import type { SessionFile } from '../../../../../hooks/shared/sessions/domain/entities/session_file'
import type { Task } from '../../../../../types'
import type { TasksDeps } from '../../tasks/api/scope'
import { observeTask } from './observation'

const NOW = 1_000_000
let sessions: SessionFile[] = []
vi.mock('../../../../../hooks/shared/sessions/data/repositories/sessions_repository_impl', () => ({ sessionsRepositoryImpl: () => ({ list: async () => sessions }) }))

const session = (over: Partial<SessionFile> = {}) => ({ id: 's-1', projectPath: '/repo', isTurnRunning: false, cup: { mood: 'idle', line: '' }, heartbeat: NOW, ...over }) as SessionFile
const d = { host: {}, home: '/home', now: () => NOW, log: { error: vi.fn() } } as unknown as TasksDeps
const stateOf = async (over: Partial<Task> = {}) => (await observeTask(d, '/repo', { id: 'one', state: 'current', ...over } as Task)).state

beforeEach(() => { sessions = [] })

it('tells a quest with no session open from one whose session is open and idle', async () => {
  expect(await stateOf()).toBe('paused')

  sessions = [session()]
  expect(await stateOf()).toBe('open')

  // A session that stopped writing has gone, and one in another folder isn't this quest's.
  sessions = [session({ heartbeat: NOW - 91_000 }), session({ workingPath: '/elsewhere' })]
  expect(await stateOf()).toBe('paused')
})

it('puts a running turn, a question and a review before an open session', async () => {
  sessions = [session({ isTurnRunning: true })]
  expect(await stateOf({ review: {} as Task['review'] })).toBe('working')

  sessions = [session({ cup: { mood: 'attention', line: '' } })]
  expect(await stateOf({ review: {} as Task['review'] })).toBe('needsYou')

  sessions = [session()]
  expect(await stateOf({ review: {} as Task['review'] })).toBe('review')
})
