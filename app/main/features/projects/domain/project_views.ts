import type { AppRequest, ProjectRecord, Task } from '../../../../../types'
import { activeFeature, childrenOf, groupBacklog, homeOf, parentsOf, progressOf, sharedInto } from '../../../../../hooks/shared/backlog/domain/services/families'
import type { Entry } from '../../../../../hooks/shared/backlog/domain/services/families'
import { blockedTasks, blockedText, estimateMinutes, isBlocked, rankBacklog, suggest } from '../../../../../hooks/shared/backlog/domain/services/ranking'
import type { Ranked } from '../../../../../hooks/shared/backlog/domain/services/ranking'
import { currentTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import type { SessionFile } from '../../../../../hooks/shared/sessions/domain/entities/session_file'
import { isFresh } from '../../../../../hooks/shared/sessions/domain/services/session_rules'
import { totalMinutes } from '../../../../../hooks/shared/time/domain/services/time'
import { finishedTasks } from '../../../../../hooks/shared/time/domain/services/week_stats'
import { isOpenQuest } from '../../../../shared/plan'
import { planRealmOf } from '../../plan/domain/plan_view'
import type { ActiveQuest, BoardEntry, CriteriaSet, ProjectRow, ProjectStatus, ProjectView, QuestParent, QuestRow, SessionInfo, SessionState, VictoryRow } from '../../../../shared/engine_api'
import { xpOf } from '../../game/domain/services/game'

const RECENT_VICTORIES = 3
const BRANCH_ORDER = { current: 0, queued: 1, done: 2, removed: 3 } as const

const minutesOf = (task: Task): number => totalMinutes(task.minutesByDay)
const difficultyOf = (task: Task) => task.difficulty.actual ?? task.difficulty.expected

// The sessions in this project that are still alive, newest first.
export const sessionsIn = (sessions: SessionFile[], projectPath: string, nowMs: number): SessionFile[] =>
  sessions.filter(s => (s.projectPath === projectPath || s.workingPath === projectPath) && isFresh(s, nowMs)).sort((a, b) => b.heartbeat - a.heartbeat)

// The live session working in this very folder, for a quest's terminal: the
// one that has the quest, or else the newest. Null when none is open there.
export const sessionFor = (sessions: SessionFile[], path: string, taskId: string | null, nowMs: number): SessionFile | null => {
  const here = sessionsIn(sessions, path, nowMs).filter(s => (s.workingPath ?? s.projectPath) === path)

  return here.find(s => taskId !== null && s.currentTaskId === taskId) ?? here[0] ?? null
}

export const sessionInfoOf = (sessions: SessionFile[], projectPath: string, nowMs: number): SessionInfo => {
  const alive = sessionsIn(sessions, projectPath, nowMs)
  const newest = alive[0]
  if (newest === undefined) return { state: 'none', allowance: null }
  const state: SessionState = alive.length > 1 ? 'several' : newest.cup.mood === 'attention' ? 'needsYou' : newest.isTurnRunning ? 'working' : 'open'

  return { state, allowance: newest.allowance }
}

// First match wins: needs you, working, the current task, what waits, nothing.
// With nothing in hand, what waits is the realm's open count.
export const statusOf = (record: ProjectRecord, session: SessionState, open: number): ProjectStatus => {
  const current = currentTask(record.tasks)
  if (record.tasks.some(t => t.state === 'current' && t.review !== null)) return { kind: 'judgement' }
  if (session === 'needsYou') return { kind: 'needsYou' }
  if (session === 'working') return { kind: 'working' }
  if (current !== null) return { kind: 'current', title: current.title }

  return open === 0 ? { kind: 'nothing' } : { kind: 'waiting', count: open, title: suggest(record, null)?.title ?? null }
}

// The realm's count beside its name: the quests Plan's board counts as open,
// read the way the board reads them, so the two never disagree.
export const openQuestCount = (key: string, record: ProjectRecord): number => planRealmOf(key, record, null).quests.filter(isOpenQuest).length

export const rowOf = (key: string, record: ProjectRecord, sessions: SessionFile[], nowMs: number): ProjectRow => {
  const { state } = sessionInfoOf(sessions, record.project.path, nowMs)
  const open = openQuestCount(key, record)

  return {
    kind: 'readable',
    key,
    name: record.project.name,
    path: record.project.path,
    waiting: open,
    status: statusOf(record, state, open),
    session: state,
  }
}

const parentLine = (task: Task): QuestParent => ({ id: task.id, title: task.title })

// A set for each saga it is part of now, empty ones too, so each can be
// edited; null while one set serves them all.
const criteriaByParentOf = (task: Task, tasks: Task[]): CriteriaSet[] | null => {
  const sets = task.criteriaByParent

  return sets === undefined ? null : parentsOf(task, tasks).map(parent => ({ parent: parentLine(parent), lines: sets[parent.id] ?? [] }))
}

const questOf = (task: Task, tasks: Task[], nowMs: number, row: Ranked | null, starId: string | null, playNext: string | null): QuestRow => ({
  id: task.id,
  title: task.title,
  priority: task.priority,
  difficulty: task.difficulty.expected,
  xp: xpOf(task.difficulty.expected),
  estimateMinutes: row?.estimate ?? estimateMinutes(task, tasks),
  waitedMs: Math.max(0, nowMs - Date.parse(task.created)),
  why: task.id === starId ? (row?.why ?? null) : null,
  isStar: task.id === starId,
  isPlayNext: task.id === playNext,
  parents: parentsOf(task, tasks).map(parentLine),
  sealedBecause: isBlocked(task, tasks) ? blockedText(task, tasks) : null,
  branch: task.branch,
  created: task.created,
  description: task.description,
  criteria: task.criteria,
  criteriaByParent: criteriaByParentOf(task, tasks),
  fits: row?.fits ?? null,
  goal: task.checkpoint?.goal || null,
  acceptance: task.checkpoint?.acceptance ?? [],
  helpers: task.helpers.on,
  testProfile: task.testProfile ?? null,
  due: task.due ?? null,
})

const entryOf = (entry: Entry, tasks: Task[], nowMs: number, ranked: Ranked[], playNext: string | null): BoardEntry => {
  const starId = ranked[0]?.task.id ?? null
  const quest = (task: Task, row: Ranked | null) => questOf(task, tasks, nowMs, row, starId, playNext)
  if (entry.kind === 'task') return { kind: 'quest', quest: quest(entry.row.task, entry.row) }
  if (entry.kind === 'blocked') return { kind: 'quest', quest: quest(entry.task, null) }

  const { group } = entry
  const own = group.rows.find(r => r.task.id === group.parent.id) ?? null
  const chapters = group.rows.filter(r => r.task.id !== group.parent.id).map(r => quest(r.task, r))
  const sealedChapters = group.blocked.filter(t => t.id !== group.parent.id).map(t => quest(t, null))

  return {
    kind: 'saga',
    quest: quest(group.parent, own),
    chapters: [...chapters, ...sealedChapters],
    progress: progressOf(group.parent, tasks),
    hasStar: group.hasStar,
    shared: sharedInto(group.parent, tasks).map(t => ({ id: t.id, title: t.title, listedUnder: homeOf(t, tasks)?.title ?? '' })),
  }
}

const activeOf = (task: Task, tasks: Task[], requests: AppRequest[]): ActiveQuest => ({
  id: task.id,
  title: task.title,
  priority: task.priority,
  difficulty: task.difficulty.expected,
  xp: xpOf(task.difficulty.expected),
  branch: task.branch,
  minutes: minutesOf(task),
  started: task.started,
  isBoss: task.priority === 'urgent',
  improvingMessages: task.effort.improvingMessages,
  filesChanged: task.effort.filesChanged,
  review: task.review,
  criteria: task.criteria,
  criteriaByParent: criteriaByParentOf(task, tasks),
  helpers: task.helpers.on,
  testProfile: task.testProfile ?? null,
  due: task.due ?? null,
  testingMinutes: (task.testPeriods ?? []).reduce((sum, p) => sum + p.end - p.start, 0) / 60_000,
  minutesInChecks: task.minutesInChecks ?? 0,
  asking: requests.find(q => q.taskId === task.id)?.kind ?? null,
  codexSince: task.codexSince,
  worktreePath: task.worktreePath,
  baseBranch: task.baseBranch,
  parentIds: task.parentIds,
})

const victoryOf = (task: Task): VictoryRow => ({
  id: task.id,
  title: task.title,
  finished: task.finished!,
  minutes: minutesOf(task),
  xp: xpOf(difficultyOf(task)),
})

export const viewOf = (key: string, record: ProjectRecord, sessions: SessionFile[], nowMs: number, budget: number | null = null): ProjectView => {
  const { tasks, playNext } = record
  const ranked = rankBacklog(record, budget)
  const blocked = blockedTasks(tasks)
  const { ready, blocked: stuck } = groupBacklog(ranked, blocked, tasks)
  const current = currentTask(tasks)
  const wins = finishedTasks(tasks)
  const entry = (e: Entry) => entryOf(e, tasks, nowMs, ranked, playNext)
  // A saga is worked on through its chapters, so the counts leave it out.
  const isSaga = (task: Task) => childrenOf(task, tasks).length > 0

  return {
    kind: 'readable',
    key,
    name: record.project.name,
    path: record.project.path,
    session: sessionInfoOf(sessions, record.project.path, nowMs),
    active: current === null ? null : activeOf(current, tasks, record.requests),
    activeQuests: tasks.filter(t => t.state === 'current').map(t => ({ ...activeOf(t, tasks, record.requests), session: sessionInfoOf(sessions.filter(s => (s.workingPath ?? s.projectPath) === (t.worktreePath ?? record.project.path)), record.project.path, nowMs) })),
    branches: [...tasks].sort((a, b) => BRANCH_ORDER[a.state] - BRANCH_ORDER[b.state]).flatMap(task => task.branch === null || task.state === 'removed' ? [] : [{
      id: task.id, title: task.title, branch: task.branch, baseBranch: task.baseBranch,
      path: task.worktreePath ?? record.project.path, state: task.state,
      platform: task.state === 'current' ? (task.codexSince === null ? 'claude' as const : 'codex' as const) : null,
      parent: (() => { const home = homeOf(task, tasks); return home === null ? null : parentLine(home) })(),
    }]),
    ready: ready.map(entry),
    sealed: stuck.map(entry),
    canStart: ranked.filter(row => !isSaga(row.task)).length,
    sealedCount: blocked.filter(task => !isSaga(task)).length,
    activeSaga: activeFeature(record)?.title ?? null,
    activeSagaId: activeFeature(record)?.id ?? null,
    victories: wins.slice(0, RECENT_VICTORIES).map(victoryOf),
    victoryCount: wins.length,
    docsLogPath: record.docsLogPath,
    budget,
  }
}
