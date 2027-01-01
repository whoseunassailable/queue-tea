import { branchGraph, branchReview, mergeWorkspace } from './features/branches/test_fixtures'
import { planView } from './features/plan/test_fixtures'
import { vi } from 'vitest'

import type { AcademyChange, AcademyLive, AcademyView } from '../shared/academy'
import type { Answering } from '../shared/chat'
import type { DesignsView } from '../shared/designs'
import type { ActiveQuest, BrewProgress, ChronicleView, DayTime, EngineApi, GameView, HelperJob, HoardView, LibraryView, ManaView, MenuItem, ProjectRow, ProjectView, QuestFacts, QuestRow, Reply, SettingsPage, Victory, VictoryLine } from '../shared/engine_api'
import type { Note, NotesView } from '../shared/notes'
import type { CalendarEventInput, CalendarExport, CalendarImport, CalendarImportPreview, CalendarView } from '../shared/calendar'
import type { CanvasSave, CanvasView } from '../shared/note_canvas'
import { NO_MEETING } from '../shared/meetings'
import { checklistDraftOf } from '../shared/brew_draft'
import type { AuditProgress, TeacideView } from '../shared/teacide'
import type { TerminalAsk, TerminalInfo, TerminalPiece } from '../shared/terminal'
import { audit, evidence, finding } from './features/teacide/test_fixtures'

export const quest = (over: Partial<QuestRow> & { id: string }): QuestRow => ({
  title: over.id,
  priority: 'mid',
  difficulty: 'medium',
  xp: 25,
  estimateMinutes: 90,
  waitedMs: 86_400_000 * 6,
  why: null,
  isStar: false,
  isPlayNext: false,
  parents: [],
  sealedBecause: null,
  branch: null,
  created: '2026-10-20T09:00:00+02:00',
  description: null,
  criteria: [],
  criteriaByParent: null,
  fits: null,
  goal: null,
  acceptance: [],
  helpers: ['tea-dd'],
  testProfile: null,
  due: null,
  ...over,
})

export const activeQuest = (over: Partial<ActiveQuest> = {}): ActiveQuest => ({
  id: 'active',
  title: 'Active one',
  priority: 'high',
  difficulty: 'hard',
  xp: 50,
  branch: 'task/active',
  minutes: 14,
  started: '2026-10-27T16:00:00+01:00',
  isBoss: false,
  improvingMessages: 1,
  filesChanged: 2,
  review: null,
  criteria: [],
  criteriaByParent: null,
  helpers: ['tea-dd'],
  testProfile: null,
  due: null,
  testingMinutes: 0,
  minutesInChecks: 0,
  asking: null,
  codexSince: null,
  worktreePath: null,
  baseBranch: null,
  parentIds: [],
  ...over,
})

export const terminal = (over: Partial<TerminalInfo> = {}): TerminalInfo => ({ id: 'term-1', realm: 'demo', questId: null, kind: 'shell', name: 'PowerShell 7', folder: '/code/demo', opened: 0, state: 'running', exitCode: null, ...over })

export const VICTORY: Victory = {
  kind: 'quest',
  title: 'Active one',
  actual: 'hard',
  expected: 'hard',
  xp: 50,
  gold: 50,
  level: 2,
  didLevelUp: false,
  xpIntoLevel: 70,
  xpToNextLevel: 200,
  nextLevelAt: 300,
  hoard: 170,
  stage: 'hatchling',
  newBadges: [],
  unreadable: [],
}

export const projectRow = (key: string, over: Partial<Extract<ProjectRow, { kind: 'readable' }>> = {}): ProjectRow => ({
  kind: 'readable',
  key,
  name: key.split('-')[0]!,
  path: `/p/${key}`,
  waiting: 0,
  status: { kind: 'nothing' },
  session: 'none',
  ...over,
})

export const projectView = (key: string, over: Partial<Extract<ProjectView, { kind: 'readable' }>> = {}): ProjectView => ({
  kind: 'readable',
  key,
  name: key.split('-')[0]!,
  path: `/p/${key}`,
  session: { state: 'none', allowance: null },
  active: null,
  activeQuests: over.activeQuests ?? (over.active ? [over.active] : []),
  branches: [],
  ready: [],
  sealed: [],
  canStart: 0,
  sealedCount: 0,
  activeSaga: null,
  activeSagaId: null,
  victories: [],
  victoryCount: 0,
  docsLogPath: 'docs/task_log.md',
  budget: null,
  ...over,
})

export const GAME: GameView = {
  victories: 5,
  xp: 120,
  gold: 120,
  level: 2,
  xpIntoLevel: 20,
  xpToNextLevel: 200,
  stage: 'hatchling',
  streak: 1,
  bestStreak: 3,
  wonToday: true,
  badges: [{ id: 'firstFlame', need: 1, have: 1, earnedOn: '2026-10-20' }],
  allowance: { percent: 62, resetsAt: null },
  unreadable: [],
}

const { allowance: _allowance, unreadable: _unreadable, ...GAME_ONLY } = GAME
export const HOARD: HoardView = { game: GAME_ONLY, realms: [{ key: 'a-000001', name: 'queue-tea', victories: 4, gold: 95 }, { key: 'b-000002', name: 'Gait-feedback', victories: 1, gold: 25 }], unreadable: [] }

const WEEK = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25']
const empty = (day: string): DayTime => ({ day, onQuests: 0, elsewhere: 0 })

export const victoryLine = (over: Partial<VictoryLine> = {}): VictoryLine => ({
  id: 'won',
  title: 'Short branch names',
  priority: 'urgent',
  realm: 'queue-tea',
  realmPath: '/p/a-000001',
  started: '2026-10-22T15:58:00+02:00',
  finished: '2026-10-22T16:23:00+02:00',
  minutes: 25,
  expected: 'hard',
  actual: 'medium',
  xp: 25,
  improvingMessages: 6,
  filesRead: 2,
  filesChanged: 16,
  linesAdded: 958,
  linesRemoved: 799,
  filesTouched: 27,
  branch: 'task/short-branch',
  startCommit: 'c1fc0351234',
  ...over,
})

export const CHRONICLE: ChronicleView = {
  days: WEEK.map((day, i) => (i === 3 ? { day, onQuests: 54, elsewhere: 77 } : empty(day))),
  victories: [victoryLine()],
  minutes: 131,
  onQuests: 54,
  elsewhere: 77,
  asExpected: 0,
  harder: 0,
  easier: 1,
  xp: 25,
  lastWeek: { victories: 2, minutes: 300 },
  byQuest: [{ title: 'The boss', realm: 'a', minutes: 54 }],
  hasAny: true,
  hasTime: true,
  isThisWeek: true,
  unreadable: [],
  others: [],
}

export const QUEST_FACTS: QuestFacts = { recipe: null, messages: [], branchToBe: null, active: null, activity: { step: null, commits: [], gitUnavailable: false } }

export const SETTINGS_PAGE: SettingsPage = {
  options: { idleGapMinutes: 15, freshAtTokens: 100_000, handoffAtPercent: 90, checkTimeoutSeconds: 10 },
  isDefault: true,
  realm: { key: 'a-000001', name: 'a', path: '/p/a-000001', file: 'a-000001.json', hasCopy: true, logPath: 'notes/log.md', gitMode: 'assisted', isReadable: true },
  command: null,
}

export const DESIGNS: DesignsView = { versions: [], coming: [] }

export const NOTES: NotesView = { notes: [], unreadable: [], folder: '/Users/me/.queue-tea/notes/a-000001' }

export const note = (over: Partial<Note> = {}): Note => ({ id: 'n-00000001', title: 'Bug Bounty Helper', folder: 'Ideas', type: null, isPinned: false, tags: [], created: '2026-11-07T10:00:00+01:00', updated: '2026-11-07T10:00:00+01:00', isArchived: false, quests: [], meeting: NO_MEETING, body: '', stamp: 's-1', ...over })

export const LIBRARY: LibraryView = { reading: [], finished: [], finishedCount: 0, pagesRead: 0, pagesThisWeek: 0, pagesToday: 0 }

export const MANA: ManaView = {
  today: { day: '2026-10-27', onQuests: 19, elsewhere: 118 },
  active: { title: 'The boss', isBoss: true, minutes: 43, understandingMessages: 0, improvingMessages: 4, filesRead: 33, filesChanged: 39 },
  allowance: { percent: 62, resetsAt: null, seenAt: Date.parse('2026-10-27T17:48:00'), isStale: false },
  options: { idleGapMinutes: 15, freshAtTokens: 100_000, handoffAtPercent: 90, checkTimeoutSeconds: 10 },
  lines: { added: 812, removed: 95, since: '1649ade' },
  realmFailed: null,
}

const reply = async (key: string): Promise<Reply<ProjectView>> => ({ ok: true, data: projectView(key) })

export const ACADEMY: AcademyView = {
  key: 'a-000001', realm: 'alpha', evidence: [], lessons: [], damaged: 0,
  inUse: { status: 'original', role: 'review', lesson: null, since: null, profile: null, before: null, head: null },
  space: { used: 0, cap: 268_435_456 }, busy: null, hasPractice: false, importing: { blocked: null },
}

export const helperJob = (over: Partial<HelperJob> = {}): HelperJob => ({
  helper: 'tea-dd',
  realm: 'a-000001',
  folder: '/p/a-000001',
  order: 'Write tests for the timer',
  merge: null,
  status: 'working',
  doing: null,
  steps: 0,
  did: [],
  changed: [],
  said: null,
  asks: [],
  unread: 0,
  session: null,
  reply: null,
  error: null,
  started: Date.parse('2026-10-27T17:50:00Z'),
  finished: null,
  ...over,
})

// An engine held in memory. A test swaps any call, and `fire` plays a change.
export const fakeEngine = (over: Partial<EngineApi> = {}) => {
  const listeners = new Set<() => void>()
  const helperListeners = new Set<(jobs: HelperJob[]) => void>()
  const chatListeners = new Set<(realm: string) => void>()
  const answeringListeners = new Set<(realm: string, answering: Answering | null) => void>()
  const terminalListeners = new Set<(terminals: TerminalInfo[]) => void>()
  const pieceListeners = new Set<(piece: TerminalPiece) => void>()
  const shownListeners = new Set<(shown: TerminalInfo) => void>()
  const brewListeners = new Set<(progress: BrewProgress) => void>()
  const academyListeners = new Set<(live: AcademyLive | null) => void>()
  const academyDid = async (): Promise<Reply<AcademyChange<string>>> => ({ ok: true, data: { view: ACADEMY, result: '' } })
  const auditListeners = new Set<(progress: AuditProgress) => void>()
  const menuListeners = new Set<(item: MenuItem) => void>()
  const teacide: TeacideView = { tray: [], audits: [], running: false, setAside: null, filed: {} }
  const engine: EngineApi = {
    onMac: true,
    readAppUpdate: async () => ({ ok: true, data: { running: { version: '1.5.2', commit: 'a'.repeat(40) }, installed: null, state: { phase: 'idle', commit: null, detail: null }, available: null, canRetry: false, canRestart: false } }),
    applyAppUpdate: vi.fn(async () => ({ ok: true as const, data: { running: { version: '1.5.2', commit: 'a'.repeat(40) }, installed: null, state: { phase: 'idle' as const, commit: null, detail: null }, available: null, canRetry: false, canRestart: false } })),
    listProjects: async () => ({ ok: true, data: [projectRow('a-000001')] }),
    readProject: async key => ({ ok: true, data: projectView(key) }),
    readGame: async () => ({ ok: true, data: GAME }),
    readHoard: async () => ({ ok: true, data: HOARD }),
    readChronicle: vi.fn(async () => ({ ok: true as const, data: CHRONICLE })),
    readMana: vi.fn(async () => ({ ok: true as const, data: MANA })),
    readDesigns: vi.fn(async () => ({ ok: true as const, data: DESIGNS })),
    readDesignVersion: vi.fn(async (_key: string, folder: string) => ({ ok: true as const, data: { folder, label: folder, designs: [], comments: [], commentsProblem: null, uncommitted: 0 } })),
    readDesign: vi.fn(async () => ({ ok: false as const, error: { message: 'No design in this test.' } })),
    saveDesign: vi.fn(async () => ({ ok: true as const, data: { kind: 'saved' as const, stamp: 'saved', at: 0 } })),
    saveDesignCopy: vi.fn(async () => ({ ok: true as const, data: 'copy' })),
    restoreDesignFile: vi.fn(async () => ({ ok: true as const, data: null })),
    addDesignComment: vi.fn(async () => ({ ok: true as const, data: [] })),
    setDesignComment: vi.fn(async () => ({ ok: true as const, data: [] })),
    sendDesignComments: vi.fn(async () => ({ ok: true as const, data: null })),
    setDesignApproval: vi.fn(async () => ({ ok: true as const, data: null })),
    showDesigns: vi.fn(async () => ({ ok: true as const, data: null })),
    readSettings: async () => ({ ok: true, data: { sky: 'day', isCalm: false, lastProject: null, folds: {}, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {}, workspaceMode: 'mission' } }),
    saveSettings: vi.fn(async patch => ({ ok: true as const, data: { sky: 'day' as const, isCalm: false, lastProject: null, folds: {}, terminal: 'terminal' as const, chronicleScope: 'realm' as const, letterKeys: true, realmAccounts: {}, workspaceMode: 'mission' as const, ...patch } })),
    readSettingsPage: async () => ({ ok: true, data: SETTINGS_PAGE }),
    setTaskLog: vi.fn(async () => ({ ok: true as const, data: null })),
    setGitMode: vi.fn(async () => ({ ok: true as const, data: null })),
    showRecord: vi.fn(async () => ({ ok: true as const, data: null })),
    openFolder: vi.fn(async () => ({ ok: true as const, data: null })),
    addProject: vi.fn(async (path: string) => ({ ok: true as const, data: path })),
    restoreRealm: vi.fn(async () => ({ ok: true as const, data: 'kept.json' })),
    installCommand: vi.fn(async () => ({ ok: true as const, data: { path: '/usr/local/bin/queue-tea', needsPath: false } })),
    readGithub: vi.fn(async () => ({ ok: true as const, data: { kind: 'ready' as const, accounts: [] } })),
    startGithubLogin: vi.fn(async () => ({ ok: true as const, data: { code: 'AAAA-BBBB', url: 'https://github.com/login/device' } })),
    openGithubLogin: vi.fn(async () => ({ ok: true as const, data: null })),
    awaitGithubLogin: vi.fn(async () => ({ ok: true as const, data: { view: { kind: 'ready' as const, accounts: [] }, added: null } })),
    cancelGithubLogin: vi.fn(async () => ({ ok: true as const, data: null })),
    readLibrary: vi.fn(async () => ({ ok: true as const, data: LIBRARY })),
    addBook: vi.fn(async () => ({ ok: true as const, data: LIBRARY })),
    setBookPage: vi.fn(async () => ({ ok: true as const, data: LIBRARY })),
    finishBook: vi.fn(async () => ({ ok: true as const, data: LIBRARY })),
    removeBook: vi.fn(async () => ({ ok: true as const, data: LIBRARY })),
    readNotes: vi.fn(async () => ({ ok: true as const, data: NOTES })),
    readNoteHistory: vi.fn(async () => ({ ok: true as const, data: [] })),
    readNoteVersion: vi.fn(async () => ({ ok: false as const, error: { message: 'No note version in this test.' } })),
    restoreNoteVersion: vi.fn(async () => ({ ok: false as const, error: { message: 'No note version in this test.' } })),
    attachNoteFile: vi.fn(async () => ({ ok: true as const, data: { path: 'attachments/photo.png', kind: 'image' as const } })),
    readNoteFile: vi.fn(async (_key: string, path: string) => ({ ok: true as const, data: { path, kind: (path.endsWith('.pdf') ? 'pdf' : path.endsWith('.png') ? 'image' : 'other') as 'pdf' | 'image' | 'other' } })),
    downloadNoteFile: vi.fn(async () => ({ ok: true as const, data: true })),
    showNotes: vi.fn(async () => ({ ok: true as const, data: null })),
    exportNotes: vi.fn(async () => ({ ok: true as const, data: { folder: 'Notes backup demo-abc123 2026-11-17', notes: 2, files: 1, skipped: [] } })),
    restoreNotes: vi.fn(async () => ({ ok: true as const, data: { view: NOTES, added: 1, renamed: 0, same: 1, toHistory: 0, files: 1, skipped: [] } })),
    openLink: vi.fn(async () => ({ ok: true as const, data: null })),
    readBookmark: vi.fn(async (url: string) => ({ ok: true as const, data: { url, title: 'Example page', description: 'What the page is about.', site: 'Example' } })),
    readCanvas: vi.fn(async () => ({ ok: true as const, data: { canvas: { nodes: [], edges: [] }, stamp: null } as CanvasView })),
    saveCanvas: vi.fn(async () => ({ ok: true as const, data: { kind: 'saved' as const, stamp: 'c-2' } as CanvasSave })),
    readCalendar: vi.fn(async () => ({ ok: true as const, data: { events: [], unreadable: 0 } as CalendarView })),
    saveCalendarEvent: vi.fn(async (_key: string, id: string | null, event: CalendarEventInput) => ({ ok: true as const, data: { events: [{ id: id ?? 'e-1', ...event }], unreadable: 0 } as CalendarView })),
    removeCalendarEvent: vi.fn(async () => ({ ok: true as const, data: { events: [], unreadable: 0 } as CalendarView })),
    readCalendarImport: vi.fn(async () => ({ ok: true as const, data: null as CalendarImportPreview | null })),
    importCalendarEvents: vi.fn(async () => ({ ok: true as const, data: { view: { events: [], unreadable: 0 }, added: 0, updated: 0, same: 0 } as CalendarImport })),
    exportCalendar: vi.fn(async () => ({ ok: true as const, data: null as CalendarExport | null })),
    createNote: vi.fn(async () => ({ ok: true as const, data: { view: NOTES, id: 'n-00000001' } })),
    saveNote: vi.fn(async (_key: string, id: string, change: Pick<Note, 'title' | 'folder' | 'tags' | 'body'>) => ({ ok: true as const, data: { kind: 'saved' as const, view: NOTES, note: note({ id, ...change, stamp: 's-2' }), relinked: 0 } })),
    archiveNote: vi.fn(async () => ({ ok: true as const, data: NOTES })),
    renameFolder: vi.fn(async () => ({ ok: true as const, data: NOTES })),
    deleteNote: vi.fn(async () => ({ ok: true as const, data: NOTES })),
    fileNoteQuests: vi.fn(async (key: string) => ({ ok: true as const, data: { view: NOTES, project: projectView(key), waitsLeftOut: 0 } })),
    // BrewQuest's checklist draft of the note, as main returns it when Claude can't read.
    draftNoteQuests: vi.fn(async (_key: string, id: string) => ({ ok: true as const, data: checklistDraftOf('d-test0001', NOTES.notes.find(one => one.id === id) ?? note({ id }), []) })),
    stopNoteDraft: vi.fn(async () => ({ ok: true as const, data: null })),
    onBrewing: listener => {
      brewListeners.add(listener)

      return () => brewListeners.delete(listener)
    },
    readTeacide: vi.fn(async () => ({ ok: true as const, data: teacide })),
    readAcademy: vi.fn(async () => ({ ok: true as const, data: ACADEMY })),
    readAcademyModel: vi.fn(async () => ({ ok: true as const, data: { kind: 'none' as const } })),
    readAcademyStandings: vi.fn(async () => ({ ok: true as const, data: [] })),
    readAcademyLearning: vi.fn(async () => ({ ok: true as const, data: { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 } })),
    setAcademyLearning: vi.fn(async () => ({ ok: true as const, data: { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 } })),
    deleteAcademyOutcomes: vi.fn(async () => ({ ok: true as const, data: { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 } })),
    setAsideAcademyOutcome: vi.fn(async () => ({ ok: true as const, data: { isOn: false, isPaused: false, isDamaged: false, sortedAt: null, kept: [], review: [], fine: 0, waiting: 0 } })),
    readAcademyRun: vi.fn(async () => ({ ok: true as const, data: null })),
    readAcademyEvidence: vi.fn(async () => ({ ok: true as const, data: '' })),
    listAcademyQuests: vi.fn(async () => ({ ok: true as const, data: [] })),
    previewAcademyImport: vi.fn(async () => ({ ok: true as const, data: { parts: [], text: '', bytes: 0, maxBytes: 32_768 } })),
    importAcademyQuest: vi.fn(academyDid),
    addAcademyPractice: vi.fn(academyDid),
    deleteAcademyEvidence: vi.fn(async () => ({ ok: true as const, data: { view: ACADEMY, result: null } })),
    exportAcademy: vi.fn(async () => ({ ok: true as const, data: null })),
    importAcademyResults: vi.fn(async () => ({ ok: true as const, data: { view: ACADEMY, result: null } })),
    draftAcademyLesson: vi.fn(academyDid),
    saveAcademyLesson: vi.fn(academyDid),
    reviewAcademyLesson: vi.fn(academyDid),
    rejectAcademyLesson: vi.fn(academyDid),
    redraftAcademyLesson: vi.fn(academyDid),
    runAcademyComparison: vi.fn(academyDid),
    stopAcademyRun: vi.fn(async () => ({ ok: true as const, data: null })),
    checkAcademyCleanup: vi.fn(async () => ({ ok: true as const, data: { view: ACADEMY, result: null } })),
    approveAcademyRun: vi.fn(academyDid),
    rollBackAcademy: vi.fn(academyDid),
    onAcademyRun: listener => {
      academyListeners.add(listener)

      return () => academyListeners.delete(listener)
    },
    addTeacideEvidence: vi.fn(async () => ({ ok: true as const, data: evidence() })),
    captureTeacide: vi.fn(async () => ({ ok: true as const, data: evidence({ source: 'capture' }) })),
    removeTeacideEvidence: vi.fn(async () => ({ ok: true as const, data: null })),
    runTeacideAudit: vi.fn(async () => ({ ok: true as const, data: audit() })),
    stopTeacideAudit: vi.fn(async () => ({ ok: true as const, data: null })),
    onAuditing: listener => {
      auditListeners.add(listener)

      return () => auditListeners.delete(listener)
    },
    decideTeacideFinding: vi.fn(async () => ({ ok: true as const, data: finding({ status: 'approved', decided: '2026-12-01T10:05:00.000Z' }) })),
    sendTeacideFindings: vi.fn(async () => ({ ok: true as const, data: { noteId: 'n-test0001', title: 'Tea-cide findings', count: 1 } })),
    takeOpened: async () => ({ ok: true, data: [] }),
    readChoices: async () => ({ ok: true, data: { features: [], lone: [], parents: [], waitFor: [] } }),
    setPriority: vi.fn(reply),
    decideTaste: vi.fn(reply),
    readTasteShots: vi.fn(() => Promise.resolve({ ok: true as const, data: [] })),
    togglePlayNext: vi.fn(reply),
    fileQuest: vi.fn(reply),
    moveQuest: vi.fn(reply),
    sealQuest: vi.fn(reply),
    unsealQuest: vi.fn(reply),
    removeQuest: vi.fn(reply),
    restoreQuest: vi.fn(reply),
    editQuest: vi.fn(reply),
    setActiveSaga: vi.fn(reply),
    setTimeBudget: vi.fn(reply),
    readPlan: vi.fn(async () => ({ ok: true as const, data: planView() })),
    changePlan: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), realm: planView(key).realms[0]!, undo: [] } })),
    readQuestFacts: vi.fn(async () => ({ ok: true as const, data: QUEST_FACTS })),
    readLive: vi.fn(async () => ({ ok: true as const, data: { drift: [], mismatch: null, warning: null } })),
    switchBranch: vi.fn(async () => ({ ok: true as const, data: null })),
    readBranches: vi.fn(async () => ({ ok: true as const, data: { ...branchGraph(), tasks: [] } })),
    readBranch: vi.fn(async () => ({ ok: true as const, data: branchReview() })),
    readMergeWorkspace: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    prepareMerge: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    resolveMergeFile: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    restoreConflict: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    completeMerge: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    abandonMerge: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    runMergeChecks: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    cancelMergeChecks: vi.fn(async () => ({ ok: true as const, data: null })),
    openMergeFolder: vi.fn(async () => ({ ok: true as const, data: null })),
    showBranchFolder: vi.fn(async () => ({ ok: true as const, data: null })),
    commitBranchFiles: vi.fn(async () => ({ ok: true as const, data: branchReview() })),
    readPush: vi.fn(async () => ({ ok: false as const, error: { message: 'Remote unavailable.' } })),
    pushMerge: vi.fn(async () => ({ ok: true as const, data: mergeWorkspace() })),
    readFolderSpace: vi.fn(async () => ({ ok: true as const, data: { at: 0, folders: [] } })),
    freeFolderSpace: vi.fn(async () => ({ ok: true as const, data: { at: 0, folders: [] } })),
    removeTaskFolder: vi.fn(async () => ({ ok: true as const, data: { at: 0, folders: [] } })),
    checkStart: vi.fn(async () => ({ ok: true as const, data: { kind: 'clear' as const, step: { kind: 'make' as const, branch: 'task/first', from: 'main' } } })),
    startQuest: vi.fn(async (key: string) => ({ ok: true as const, data: { kind: 'started' as const, view: projectView(key), branch: 'task/first', notice: null, handover: { kind: 'session' as const } } })),
    openClaude: vi.fn(async () => ({ ok: true as const, data: { kind: 'opened' as const, terminal: 'terminal' as const } })),
    continueIn: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), handover: { kind: 'opened' as const, terminal: 'terminal' as const }, isCodexTimeLost: false } })),
    notYet: vi.fn(reply),
    finishQuest: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), logPath: 'docs/task_log.md', logFailedAt: null, minutes: 14, victory: VICTORY, isCodexTimeLost: false } })),
    retryTaskLog: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), logPath: 'docs/task_log.md', logFailedAt: null } })),
    putBackQuest: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), went: 'back' as const, missedCheckpoint: null, isCodexTimeLost: false } })),
    putBackNow: vi.fn(async (key: string) => ({ ok: true as const, data: { view: projectView(key), went: 'back' as const, missedCheckpoint: { lastAt: null }, isCodexTimeLost: false } })),
    copyText: vi.fn(async () => ({ ok: true as const, data: null })),
    readHelpers: async () => ({ ok: true, data: [] }),
    sendHelper: vi.fn(async (key: string, helper: HelperJob['helper'], order: string) => ({ ok: true as const, data: helperJob({ realm: key, helper, order }) })),
    concileMerge: vi.fn(async (key: string, helper: HelperJob['helper'], operationId: string) => ({ ok: true as const, data: helperJob({ realm: key, helper, merge: operationId, order: 'Resolve the conflicts' }) })),
    answerHelper: vi.fn(async () => ({ ok: true as const, data: null })),
    stopHelper: vi.fn(async () => ({ ok: true as const, data: null })),
    onHelpers: listener => {
      helperListeners.add(listener)

      return () => helperListeners.delete(listener)
    },
    readShells: async () => ({ ok: true, data: [{ id: 'pwsh', name: 'PowerShell 7' }, { id: 'git-bash', name: 'Git Bash' }] }),
    readTerminals: async () => ({ ok: true, data: [] }),
    openTerminal: vi.fn(async (key: string, ask: TerminalAsk) => ({ ok: true as const, data: terminal({ realm: key, questId: ask.questId }) })),
    readTerminal: vi.fn(async () => ({ ok: true as const, data: { text: '', next: 0, isCut: false } })),
    typeInTerminal: vi.fn(async () => ({ ok: true as const, data: null })),
    tellSession: vi.fn(async () => ({ ok: true as const, data: null })),
    pauseSession: vi.fn(async () => ({ ok: true as const, data: null })),
    sizeTerminal: vi.fn(async () => ({ ok: true as const, data: null })),
    closeTerminal: vi.fn(async () => ({ ok: true as const, data: { kind: 'closed' as const } })),
    readChat: async () => ({ ok: true, data: { messages: [], answering: null, waiting: [], resting: [], brains: [{ kind: 'claude' }], brain: null } }),
    pickBrain: vi.fn(async () => ({ ok: true as const, data: null })),
    readMinds: async () => ({ ok: true, data: { claude: 'ready', chatgpt: 'ready', local: 'ready' } }),
    warmChat: async () => ({ ok: true, data: null }),
    sayInChat: vi.fn(async () => ({ ok: true as const, data: null })),
    takeBack: vi.fn(async () => ({ ok: true as const, data: null })),
    stopAnswer: vi.fn(async () => ({ ok: true as const, data: null })),
    doCard: vi.fn(async () => ({ ok: true as const, data: null })),
    dropCard: vi.fn(async () => ({ ok: true as const, data: null })),
    readMemories: async () => ({ ok: true, data: {} }),
    forgetMemory: vi.fn(async () => ({ ok: true as const, data: {} })),
    clearChat: vi.fn(async () => ({ ok: true as const, data: null })),
    onChat: listener => {
      chatListeners.add(listener)

      return () => chatListeners.delete(listener)
    },
    onAnswering: listener => {
      answeringListeners.add(listener)

      return () => answeringListeners.delete(listener)
    },
    readPlace: async place => ({ ok: true, data: { folder: '/code/demo', branch: place.questId === null ? 'main' : 'task/active', isRepo: true, working: null } }),
    readFolder: vi.fn(async () => ({ ok: true as const, data: { entries: [], isCut: false } })),
    rewrite: vi.fn(async (_key, ask) => ({ ok: true as const, data: { text: ask.picked.toUpperCase(), by: 'gpt-oss:20b' } })),
    stopRewrite: vi.fn(async () => ({ ok: true as const, data: null })),
    firstThere: vi.fn(async (_place, choices) => ({ ok: true as const, data: choices.map(() => null) })),
    readStamps: vi.fn(async (_place, paths) => ({ ok: true as const, data: paths.map(() => 's1') })),
    readFile: vi.fn(async () => ({ ok: true as const, data: { kind: 'text' as const, text: 'text\n', stamp: 's1', isReadOnly: false } })),
    saveFile: vi.fn(async () => ({ ok: true as const, data: { kind: 'saved' as const, stamp: 's2' } })),
    makeFile: vi.fn(async () => ({ ok: true as const, data: null })),
    moveFile: vi.fn(async () => ({ ok: true as const, data: null })),
    trashFile: vi.fn(async () => ({ ok: true as const, data: null })),
    showFile: vi.fn(async () => ({ ok: true as const, data: null })),
    listFiles: vi.fn(async () => ({ ok: true as const, data: { paths: [], isCut: false } })),
    searchFiles: vi.fn(async () => ({ ok: true as const, data: { hits: [], isCut: false } })),
    readChanges: vi.fn(async () => ({ ok: true as const, data: { branch: 'main', base: 'HEAD', files: [] } })),
    readSides: vi.fn(async () => ({ ok: true as const, data: { before: null, after: null, isBinary: false } })),
    runCells: vi.fn(async () => ({ ok: true as const, data: null })),
    interruptKernel: vi.fn(async () => ({ ok: true as const, data: null })),
    stopKernel: vi.fn(async () => ({ ok: true as const, data: null })),
    readKernels: async () => ({ ok: true, data: [] }),
    onKernels: () => () => {},
    onKernelNews: () => () => {},
    onSaveAll: () => () => {},
    tellUnsaved: vi.fn(async () => ({ ok: true as const, data: null })),
    onTerminals: listener => {
      terminalListeners.add(listener)

      return () => terminalListeners.delete(listener)
    },
    onTerminalPiece: listener => {
      pieceListeners.add(listener)

      return () => pieceListeners.delete(listener)
    },
    onTerminalShown: listener => {
      shownListeners.add(listener)

      return () => shownListeners.delete(listener)
    },
    onChange: listener => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    onMenu: listener => {
      menuListeners.add(listener)

      return () => menuListeners.delete(listener)
    },
    onOpened: () => () => {},
    log: vi.fn(),
    ...over,
  }

  return { engine, fire: () => listeners.forEach(listener => listener()), tellChat: (realm: string) => chatListeners.forEach(listener => listener(realm)), tellAnswering: (realm: string, answering: Answering | null) => answeringListeners.forEach(listener => listener(realm, answering)), tellTerminals: (terminals: TerminalInfo[]) => terminalListeners.forEach(listener => listener(terminals)), printPiece: (piece: TerminalPiece) => pieceListeners.forEach(listener => listener(piece)), showTerminal: (shown: TerminalInfo) => shownListeners.forEach(listener => listener(shown)), tellHelpers: (jobs: HelperJob[]) => helperListeners.forEach(listener => listener(jobs)), tellBrewing: (progress: BrewProgress) => brewListeners.forEach(listener => listener(progress)), tellAuditing: (progress: AuditProgress) => auditListeners.forEach(listener => listener(progress)), tellAcademy: (live: AcademyLive | null) => academyListeners.forEach(listener => listener(live)), tellMenu: (item: MenuItem) => menuListeners.forEach(listener => listener(item)) }
}
