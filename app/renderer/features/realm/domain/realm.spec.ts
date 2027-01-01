import { describe, expect, it } from 'vitest'

import type { TerminalInfo } from '../../../../shared/terminal'
import { t } from '../../../l10n/en'
import { activeQuest, helperJob, terminal } from '../../../test_support'
import { helperNow, jobIdOf, NEWS_MS } from './helper_state'
import { isRunning, runStateOf, sessionOf, workspaceOf } from './realm_view'

const now = 1_000_000
const none = { answering: null, job: null, learningIn: null, now }

describe('what a helper is doing', () => {
  it('rests until something of its own runs', () => {
    expect(helperNow('tea-dd', none).mood).toBe('idle')
    expect(helperNow('tea-dd', { ...none, answering: { realm: 'demo', from: 'tea-ch', text: '', doing: null } }).mood).toBe('idle')
  })

  it('thinks until the first words of its answer, then talks', () => {
    const answering = { realm: 'demo', from: 'brewquest' as const, text: '', doing: null }
    expect(helperNow('brewquest', { ...none, answering }).mood).toBe('thinking')
    expect(helperNow('brewquest', { ...none, answering: { ...answering, text: 'Two' } }).mood).toBe('talking')
  })

  it('works while its job does, and names the realm and what it does there', () => {
    const doing = { kind: 'reading' as const, target: 'a.ts' }
    expect(helperNow('tea-dd', { ...none, job: helperJob({ doing }) })).toEqual({ mood: 'working', doing, realm: 'a-000001' })
  })

  it.each([['done', 'celebrating'], ['failed', 'confused'], ['stopped', 'stopped']] as const)('a job that ended as %s shows as %s while it is news', (status, mood) => {
    const job = helperJob({ status, finished: now })
    expect(helperNow('tea-dd', { ...none, job }).mood).toBe(mood)
    expect(helperNow('tea-dd', { ...none, job, now: now + NEWS_MS }).mood).toBe(mood)
    expect(helperNow('tea-dd', { ...none, job, now: now + NEWS_MS + 1 }).mood).toBe('idle')
  })

  it('only Tea-ch learns, and only while a comparison runs', () => {
    expect(helperNow('tea-ch', { ...none, learningIn: 'demo' })).toMatchObject({ mood: 'learning', realm: 'demo' })
    expect(helperNow('tea-dd', { ...none, learningIn: 'demo' }).mood).toBe('idle')
  })

  it('BrewQuest and Tea-ch take no orders of their own', () => {
    expect([jobIdOf('brewquest'), jobIdOf('tea-ch'), jobIdOf('tea-dd')]).toEqual([null, null, 'tea-dd'])
  })
})

describe('when something happened', () => {
  const midday = new Date(2026, 11, 31, 12, 0).getTime()

  it('is the time today, and the day too before that', () => {
    expect(t.realm.at(new Date(2026, 11, 31, 9, 5).getTime(), midday)).toBe('09:05')
    expect(t.realm.at(new Date(2026, 11, 30, 23, 50).getTime(), midday)).toBe('30 Dec 23:50')
  })
})

describe('how a realm is shown', () => {
  it('as it was left, else as the last realm was, else for company', () => {
    const left = { mode: 'mission' as const, isDockOpen: true }
    expect(workspaceOf({ workspaces: { a: left }, workspaceMode: 'developer' }, 'a')).toEqual(left)
    expect(workspaceOf({ workspaces: { a: left }, workspaceMode: 'developer' }, 'b')).toEqual({ mode: 'developer', isDockOpen: false })
    expect(workspaceOf({}, 'b').mode).toBe('companion')
  })
})

describe('a quest’s session', () => {
  it('is the newest that still runs in this realm, and never a plain shell', () => {
    const mine = { questId: 'q', kind: 'claude' as const }
    const all = [terminal({ ...mine, id: 'old' }), terminal({ ...mine, id: 'new' }), terminal({ ...mine, id: 'ended', state: 'ended' }), terminal({ questId: 'q', id: 'shell' }), terminal({ ...mine, id: 'far', realm: 'other' })]
    expect(sessionOf(all, 'demo', 'q', null)?.id).toBe('new')
    expect(sessionOf(all, 'demo', 'other', null)).toBeNull()
  })

  it('is the one of the program the quest is with, even when the other is newer', () => {
    const since = '2026-10-27T17:00:00+01:00'
    const of = (...kinds: TerminalInfo['kind'][]) => kinds.map(kind => terminal({ id: kind, questId: 'q', kind }))
    expect(sessionOf(of('claude', 'codex'), 'demo', 'q', null)?.id).toBe('claude')
    expect(sessionOf(of('claude', 'local'), 'demo', 'q', null)?.id).toBe('claude')
    expect(sessionOf(of('codex', 'claude'), 'demo', 'q', since)?.id).toBe('codex')
    expect(sessionOf(of('local', 'claude'), 'demo', 'q', since)?.id).toBe('local')
  })

  it('is the other program’s when that is all there is', () => {
    expect(sessionOf([terminal({ id: 'codex', questId: 'q', kind: 'codex' })], 'demo', 'q', null)?.id).toBe('codex')
    expect(sessionOf([terminal({ id: 'claude', questId: 'q', kind: 'claude' })], 'demo', 'q', '2026-10-27T17:00:00+01:00')?.id).toBe('claude')
  })

  it('says what is known of it, and counts only real work as running', () => {
    const claude = terminal({ kind: 'claude' })
    const at = (state: 'none' | 'working' | 'open' | 'needsYou' | 'several') => activeQuest({ session: { state, allowance: null } })
    expect(runStateOf(at('none'), null)).toBe('none')
    expect(runStateOf(at('none'), claude)).toBe('waiting')
    expect(runStateOf(at('working'), claude)).toBe('working')
    expect(runStateOf(at('open'), claude)).toBe('waiting')
    expect(runStateOf(at('needsYou'), claude)).toBe('judge')
    expect(runStateOf(activeQuest(), terminal({ kind: 'local' }))).toBe('local')
    expect(runStateOf(activeQuest({ codexSince: '2026-10-27T17:00:00+01:00' }), null)).toBe('codex')
    expect(['judge', 'working', 'waiting', 'codex', 'local', 'none'].filter(state => isRunning(state as never))).toEqual(['working', 'codex', 'local'])
  })
})
