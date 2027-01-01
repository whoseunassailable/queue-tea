import { randomBytes } from 'node:crypto'
import { appendFileSync } from 'node:fs'
import { readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, protocol, shell } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'

import { CHANNELS } from '../shared/engine_api'
import type { MenuItem, Opened } from '../shared/engine_api'
import { NOTE_FILE_SCHEME } from '../shared/note_attachments'
import { appMenu } from './core/app_menu'
import { BUSY_PROBE, GH_CODE_WAIT_MS, GH_LOGIN_WAIT_MS, GH_PATHS, LOG_FILE, projectsFolder, RESTART_FILE, SETTINGS_FILE, UPDATE_CHECK_MS, WATCH_SETTLE_MS, WINDOW } from './core/constants'
import { appIdOf, flavorOf } from './core/flavor'
import { createLogger, fileSink } from './core/logger'
import { MESSAGES, UPDATE_TEXT } from './core/messages'
import { flushFile, nodeHost } from './core/node_host'
import { codexConfigArgs, installCodexSkills, linkCompanionSkills } from './features/codex/data/setup'
import { onlyKnownPrograms } from './core/programs'
import { stopProcesses, streamProcess } from './core/stream_process'
import { launcher, windowChrome } from './core/platform'
import { reply } from './core/reply'
import { watchFolders } from './core/watcher'
import { readChronicle } from './features/chronicle/api/chronicle_api'
import { readGame, readHoard } from './features/game/api/game_api'
import { readMana } from './features/mana/api/mana_api'
import { githubApi } from './features/github/api/github_api'
import { calendarApi } from './features/calendar/api/calendar_api'
import { libraryApi } from './features/library/api/library_api'
import { notesApi } from './features/notes/api/notes_api'
import { placeFileResponse } from './features/files/api/place_protocol'
import { noteFileResponse } from './features/notes/api/note_protocol'
import { designsApi } from './features/designs/api/designs_api'
import { helpersApi } from './features/helpers/api/helpers_api'
import { newAsks } from './features/helpers/domain/new_asks'
import { brewquestApi } from './features/brewquest/api/brewquest_api'
import { academyApi } from './features/teach/api/academy_api'
import { learningApi } from './features/teach/api/learning_api'
import { ollama } from './features/teach/data/ollama'
import { chatApi } from './features/chat/api/chat_api'
import { rewriteApi } from './features/chat/api/rewrite_api'
import { chatStore } from './features/chat/data/chat_store'
import { chatgptTalk, codexOn } from './features/chat/data/chatgpt_talk'
import { claudeTalk } from './features/chat/data/claude_talk'
import { mindChecks } from './features/chat/data/mind_checks'
import { PERSONAS } from './features/chat/domain/chat_helpers'
import { CHAT_TEXT } from './features/chat/domain/chat_text'
import { localModels } from './features/models/data/local_models'
import { localTalk, localWake } from './features/models/data/local_talk'
import { localArgs, localRuns } from './features/tasks/data/local_runs'
import { writeWhole } from './features/files/data/disk'
import { filesApi } from './features/files/api/files_api'
import { kernelApi } from './features/notebooks/api/kernel_api'
import { findPython, startDriver, venvsFor } from './features/notebooks/data/python'
import { createLeaving } from './features/files/domain/leaving'
import { terminalApi } from './features/terminal/api/terminal_api'
import type { LineAsk } from './features/terminal/api/terminal_api'
import { runningIn } from './features/terminal/data/children'
import { startPtyFrom } from './features/terminal/data/pty'
import { shellsOn } from './features/terminal/domain/shells'
import type { FindProgram } from './features/terminal/domain/shells'
import { teacideApi } from './features/teacide/api/teacide_api'
import { judgementWatch } from './features/notify/domain/judgements'
import { installCommand, openedFromUrl } from './features/opening/api/opening_api'
import { scanRecords } from './features/projects/data/projects_source'
import { listProjects, readProject } from './features/projects/api/projects_api'
import * as realms from './features/realms/api/realms_api'
import { DEFAULT_SETTINGS, readSettings, saveSettings } from './features/settings/api/settings_api'
import * as back from './features/tasks/api/back_api'
import { readQuestFacts } from './features/tasks/api/detail_api'
import * as finish from './features/tasks/api/finish_api'
import * as live from './features/tasks/api/live_api'
import * as branches from './features/branches/api/branch_api'
import * as space from './features/branches/api/space_api'
import { runMergeChecks, cancelMergeChecks } from './features/branches/api/checks_api'
import { commitBranchFiles } from './features/branches/api/commit_api'
import { readPush, pushMerge } from './features/branches/api/push_api'
import { nodeUserGit } from './features/branches/data/user_git'
import * as setOut from './features/tasks/api/start_api'
import * as tasks from './features/tasks/api/tasks_api'
import * as taste from './features/tasks/api/taste_api'
import { changePlan, readPlan } from './features/plan/api/plan_api'
import { commitOfProvenance, relaunchArgv, restoredOf, versionOfPlist, versionOfStaged } from './features/update/data/bundle'
import { STAGED_SETUP, updateFolder } from '../tools/update_runner.mjs'
import type { Restored } from './features/update/data/bundle'
import { clearStaged, startApart, windowsInstallArgv } from './features/update/data/windows_install'
import { updateWatch } from './features/update/domain/update_watch'
import { updateService } from './features/update/data/update_service'
import type { Provenance } from '../tools/release_guard.mjs'
import { OUTCOMES } from '../../hooks/features/teach/domain/constants/outcomes'
import { sessionsFolder } from '../../hooks/shared/sessions/domain/services/session_rules'

// How often the window hears from main with no file event, so a session that
// stopped sending heartbeats goes stale on screen.
const SWEEP_MS = 5_000
const STALE_CHECK_MS = 30_000
const OLLAMA_PORT = Number(process.env.QUEUE_TEA_OLLAMA_PORT ?? 11434)

// Set by the build: empty for prod and for development.
declare const QUEUE_TEA_BUILT_FLAVOR: string
declare const QUEUE_TEA_SOURCE: Provenance

onlyKnownPrograms(process.platform)
const flavor = flavorOf(process.env.QUEUE_TEA_FLAVOR ?? (QUEUE_TEA_BUILT_FLAVOR || undefined), app.isPackaged)
protocol.registerSchemesAsPrivileged([{ scheme: NOTE_FILE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])
app.setAppUserModelId(appIdOf(flavor))
app.setName(flavor === 'prod' ? 'Queue-tea' : `Queue-tea ${flavor}`)
const userData = process.env.QUEUE_TEA_USER_DATA ?? join(app.getPath('appData'), app.getName())
app.setPath('userData', userData)

const logFile = join(app.getPath('logs'), LOG_FILE)
const log = createLogger(flavor, fileSink(logFile, flavor))

// Whatever slips through is logged, so nothing fails silently.
process.on('uncaughtException', err => log.error('uncaught exception in main', err))
process.on('unhandledRejection', err => log.error('unhandled rejection in main', err))

const home = (process.env.HOME ?? app.getPath('home')).replace(/\/+$/, '')
const host = nodeHost(log, async url => {
  try {
    await shell.openExternal(url)

    return { exitCode: 0, stdout: '', stderr: '' }
  } catch (err) {
    return { exitCode: 1, stdout: '', stderr: err instanceof Error ? err.message : String(err) }
  }
})
const projects = { host, home, now: () => Date.now(), log }
const game = { ...projects, offsetMinutes: () => -new Date().getTimezoneOffset() }
const settings = { host, file: join(app.getPath('userData'), SETTINGS_FILE), log }
const localQuests = localRuns({ ...projects, write: writeWhole })
const quests = {
  ...game,
  newId: () => `t-${randomBytes(4).toString('hex')}`,
  terminal: async () => {
    const chosen = await readSettings(settings)

    return chosen.ok ? chosen.data.terminal : DEFAULT_SETTINGS.terminal
  },
  copy: (text: string) => clipboard.writeText(text),
  launcher,
  localRuns: localQuests,
  inside: { openLine: (ask: LineAsk) => terminals.openLine(ask), showSession: (folder: string, of: 'claude' | 'codex') => terminals.showSession(folder, of) },
  prepareCodex: async (path: string) => {
    try {
      const server = app.isPackaged ? join(process.resourcesPath, 'codex/server.cjs') : join(__dirname, '../codex/server.cjs')
      if (!(await host.exists(server))) throw new Error('Build the Queue-tea Codex server before opening a session.')
      await installCodexSkills(join(home, '.agents/skills'))
      const companions = await linkCompanionSkills(join(home, '.agents/skills'), home)
      if (companions.missing.length > 0) log.warn(`Codex companion skills unavailable: ${companions.missing.join(', ')}`)

      return [...codexConfigArgs({ command: process.execPath, server, electron: true }, path), ...localArgs(await localQuests.modelIn(path))]
    } catch (err) {
      log.error('preparing Queue-tea for Codex failed', err)
      throw err
    }
  },
}

// Terminals belong to main: a page that closes or reloads ends none of them.
const everyWindow = (channel: string, value: unknown) => {
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send(channel, value)
}
const findProgram: FindProgram = async name => {
  if (/[\\/]/.test(name)) return (await host.exists(name)) ? name : null
  const ran = await host.run([isWindows ? 'where.exe' : 'which', name], home)

  return ran.exitCode === 0 ? (ran.stdout.split(/\r?\n/)[0]?.trim() || null) : null
}
let foundShells: ReturnType<typeof shellsOn> | null = null
const terminals = terminalApi({
  ...quests,
  platform: process.platform,
  env: process.env,
  // Looked up once: a shell isn't installed while the app runs, as a rule.
  shells: () => (foundShells ??= shellsOn(process.platform, process.env.SHELL, findProgram)),
  start: startPtyFrom(app.isPackaged ? join(process.resourcesPath, 'pty') : join(__dirname, '../pty')),
  runningIn: pid => runningIn(host, log, process.platform, pid, home),
  newTerminalId: () => `term-${randomBytes(4).toString('hex')}`,
  tell: list => everyWindow(CHANNELS.terminals, list),
  print: piece => everyWindow(CHANNELS.terminalPiece, piece),
  show: terminal => everyWindow(CHANNELS.terminalShown, terminal),
})

const files = filesApi({
  ...quests,
  trash: path => shell.trashItem(path), reveal: path => shell.showItemInFolder(path), openOutside: path => shell.openPath(path),
  // A notebook's Python follows it to its new name.
  moved: (place, from, to) => kernels.moved(place, from, to),
})
const kernels = kernelApi({
  log,
  locate: files.locate,
  python: ({ full, folder, realmFolder }) => findPython(host, findProgram, home, venvsFor(dirname(full), folder, realmFolder, process.platform)),
  start: (ask, on) => startDriver({ ...ask, home, env: process.env }, on),
  tell: list => everyWindow(CHANNELS.kernels, list),
  say: news => everyWindow(CHANNELS.kernelNews, news),
})

const branchActions = { ...quests, userGit: nodeUserGit(log), reveal: (path: string) => shell.showItemInFolder(path), published: (repo: string, remote: string, branch: string, commit: string) => updates.published(repo, remote, branch, commit) }

const places = {
  ...game,
  commandDirs: ['/usr/local/bin', '/opt/homebrew/bin', `${home}/.local/bin`],
  reveal: (path: string) => shell.showItemInFolder(path),
  pickFolder: async (buttonLabel?: string) => {
    const window = BrowserWindow.getFocusedWindow()
    const options = { buttonLabel, properties: ['openDirectory' as const, 'createDirectory' as const] }
    const picked = window === null ? await dialog.showOpenDialog(options) : await dialog.showOpenDialog(window, options)

    return picked.canceled ? null : (picked.filePaths[0] ?? null)
  },
}

const github = githubApi({ host, home, log, ghPaths: [`${home}/.local/bin/gh`, ...GH_PATHS], codeWaitMs: GH_CODE_WAIT_MS, loginWaitMs: GH_LOGIN_WAIT_MS })
const library = libraryApi({ ...game, newId: () => `b-${randomBytes(4).toString('hex')}` })
const calendar = calendarApi({
  ...projects,
  newId: () => `e-${randomBytes(4).toString('hex')}`,
  zone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  pickIcsFile: async () => {
    const window = BrowserWindow.getFocusedWindow()
    const options = { properties: ['openFile' as const], filters: [{ name: 'Calendar', extensions: ['ics', 'ical', 'icalendar', 'ifb'] }] }
    const picked = window === null ? await dialog.showOpenDialog(options) : await dialog.showOpenDialog(window, options)

    return picked.canceled ? null : (picked.filePaths[0] ?? null)
  },
  sizeOf: async (path: string) => (await stat(path)).size,
  chooseIcsSave: async (name: string) => {
    const window = BrowserWindow.getFocusedWindow()
    const options = { defaultPath: name, filters: [{ name: 'Calendar', extensions: ['ics'] }] }
    const picked = window === null ? await dialog.showSaveDialog(options) : await dialog.showSaveDialog(window, options)

    return picked.canceled || picked.filePath === undefined ? null : picked.filePath
  },
})
const notes = notesApi({ ...quests, newNoteId: () => `n-${randomBytes(4).toString('hex')}`, reveal: (path: string) => shell.showItemInFolder(path), pickFolder: places.pickFolder,
  saveNoteFile: async (name, bytes) => {
    const window = BrowserWindow.getFocusedWindow()
    const options = { defaultPath: name }
    const picked = window === null ? await dialog.showSaveDialog(options) : await dialog.showSaveDialog(window, options)
    if (picked.canceled || picked.filePath === undefined) return false
    await writeFile(picked.filePath, bytes)

    return true
  },
})
const askingAnew = newAsks()
// Each change to a helper's work goes to every window as it happens.
const helpers = helpersApi({
  ...quests,
  stream: streamProcess,
  tell: jobs => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(CHANNELS.helpers, jobs)
    void chat.hearHelpers(jobs)
    // Away, you'd never see that it waits.
    const asking = askingAnew(jobs)
    if (BrowserWindow.getFocusedWindow() === null) for (const job of asking) notify(MESSAGES.helperAsks(PERSONAS[job.helper].name), job.realm)
  },
})
const codex = codexOn({ platform: process.platform, arch: process.arch, find: findProgram, exists: host.exists, node: process.execPath })
const readMinds = mindChecks({ stream: streamProcess, log, home, codex, models: localModels(OLLAMA_PORT, log), hasOllama: async () => (await findProgram('ollama')) !== null })
// The minds that aren't on this computer, each through the program the person is signed in to.
const cloud = {
  claude: claudeTalk({ stream: streamProcess, log, home }),
  chatgpt: chatgptTalk({ stream: streamProcess, log, home, program: codex }),
}
// The realm's chat: models on this computer through Ollama, or Claude or ChatGPT when one was picked.
const chat = chatApi({
  ...quests,
  store: chatStore({ ...projects, write: writeWhole }, CHAT_TEXT),
  newChatId: () => `c-${randomBytes(6).toString('hex')}`,
  models: localModels(OLLAMA_PORT, log),
  talk: localTalk(OLLAMA_PORT),
  wake: localWake(OLLAMA_PORT),
  cloud,
  helpers,
  files,
  notes,
  calendar,
  zone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  tellQuest: (realm, questId, words) => terminals.tellQuest(realm, questId, words),
  changed: realm => everyWindow(CHANNELS.chat, realm),
  answering: (realm, answering) => everyWindow(CHANNELS.answering, { realm, answering }),
})
const rewriting = rewriteApi({
  ...quests,
  brainFor: async realm => {
    const view = await chat.readChat(realm)

    return view.ok ? view.data.brain : null
  },
  models: localModels(OLLAMA_PORT, log),
  talk: localTalk(OLLAMA_PORT),
  cloud,
})
// BrewQuest reads a note with Claude Code; each change to what it's reading goes to every window.
const brewquest = brewquestApi({
  ...quests,
  stream: streamProcess,
  newDraftId: () => `d-${Date.now().toString(36)}${randomBytes(2).toString('hex')}`,
  readNotes: notes.readNotes,
  tell: progress => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(CHANNELS.brewing, progress)
  },
})
// Tea-cide audits screenshots with Claude Code; each change to what it's doing goes to every window.
const teacide = teacideApi({
  ...quests,
  stream: streamProcess,
  importImage: (key, upload) => notes.attachNoteFile(key, null, upload),
  createNote: (key, input) => notes.createNote(key, input),
  readNotes: key => notes.readNotes(key),
  tell: progress => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(CHANNELS.auditing, progress)
  },
})
// Tea-ch's Academy; each step of a running comparison goes to every window.
const academy = academyApi({
  ...quests,
  probe: () => ollama.probe(),
  flush: flushFile,
  chooseSave: async (name: string) => {
    const window = BrowserWindow.getFocusedWindow()
    const options = { defaultPath: name, filters: [{ name: 'JSON', extensions: ['json'] }] }
    const picked = window === null ? await dialog.showSaveDialog(options) : await dialog.showSaveDialog(window, options)

    return picked.canceled || picked.filePath === '' ? null : picked.filePath
  },
  chooseOpen: async () => {
    const window = BrowserWindow.getFocusedWindow()
    const options: Electron.OpenDialogOptions = { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] }
    const picked = window === null ? await dialog.showOpenDialog(options) : await dialog.showOpenDialog(window, options)

    const path = picked.canceled ? undefined : picked.filePaths[0]

    return path === undefined ? null : { path, bytes: (await stat(path)).size }
  },
  paceMs: 900,
  tell: live => {
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(CHANNELS.academyRun, live)
  },
})
// Tea-ch's learning from finished quests, for realms that turned it on.
const learning = learningApi({ ...quests, flush: flushFile, changed: () => tellWindows() })
const lookAndSort = () => void learning.look().then(learning.tick)
const designs = designsApi({
  ...quests,
  reveal: (path: string) => shell.showItemInFolder(path),
  listFolders: async (dir: string) => {
    try {
      return (await readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name)
    } catch (err) {
      // A realm with no docs/designs yet has no designs; anything else is a fault.
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  },
})

// Engine calls still changing something. A restart in the middle of one could
// lose a save; one that only reads is read again by the new copy, and the
// window reads every 30 s, so counting reads would hold an update off for good.
let callsRunning = 0
const READS = /^engine:(list|read|check)-/

const handle = (channel: string, work: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown) =>
  ipcMain.handle(channel, async (event, ...args) => {
    const allowed = process.env.ELECTRON_RENDERER_URL ?? pathToFileURL(join(__dirname, '../renderer/index.html')).href
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame?.url.split('#')[0] !== new URL(allowed).href.split('#')[0]) {
      log.warn(`Refused engine request from an unexpected frame: ${channel}`)
      return { ok: false, error: { message: MESSAGES.badValue } }
    }
    if (READS.test(channel) || channel === CHANNELS.applyAppUpdate) return work(event, ...args)
    callsRunning += 1
    try {
      return await work(event, ...args)
    } finally {
      callsRunning -= 1
    }
  })

const serveEngine = () => {
  handle(CHANNELS.readAppUpdate, () => reply(log, UPDATE_TEXT.failed, updates.read))
  handle(CHANNELS.applyAppUpdate, () => reply(log, UPDATE_TEXT.failed, updates.apply))
  handle(CHANNELS.listProjects, () => listProjects(projects))
  handle(CHANNELS.readProject, (_, key: unknown) => readProject(projects, key))
  handle(CHANNELS.readGame, () => readGame(game))
  handle(CHANNELS.readHoard, () => readHoard(game))
  handle(CHANNELS.readChronicle, (_, scope: unknown, day: unknown) => readChronicle(game, scope, day))
  handle(CHANNELS.readMana, (_, key: unknown, scope: unknown) => readMana(quests, key, scope))
  handle(CHANNELS.readDesigns, (_, key: unknown) => designs.readDesigns(key))
  handle(CHANNELS.readDesignVersion, (_, key: unknown, folder: unknown) => designs.readDesignVersion(key, folder))
  handle(CHANNELS.readDesign, (_, key: unknown, folder: unknown, id: unknown) => designs.readDesign(key, folder, id))
  handle(CHANNELS.saveDesign, (_, key: unknown, folder: unknown, id: unknown, scene: unknown, stamp: unknown) => designs.saveDesign(key, folder, id, scene, stamp))
  handle(CHANNELS.saveDesignCopy, (_, key: unknown, folder: unknown, id: unknown, scene: unknown) => designs.saveDesignCopy(key, folder, id, scene))
  handle(CHANNELS.restoreDesignFile, (_, key: unknown, folder: unknown, file: unknown) => designs.restoreDesignFile(key, folder, file))
  handle(CHANNELS.addDesignComment, (_, key: unknown, folder: unknown, comment: unknown) => designs.addDesignComment(key, folder, comment))
  handle(CHANNELS.setDesignComment, (_, key: unknown, folder: unknown, id: unknown, isResolved: unknown) => designs.setDesignComment(key, folder, id, isResolved))
  handle(CHANNELS.sendDesignComments, (_, key: unknown, folder: unknown, next: unknown) => designs.sendDesignComments(key, folder, next))
  handle(CHANNELS.setDesignApproval, (_, key: unknown, folder: unknown, isApproved: unknown) => designs.setDesignApproval(key, folder, isApproved))
  handle(CHANNELS.showDesigns, (_, key: unknown) => designs.showDesigns(key))
  handle(CHANNELS.readSettings, () => readSettings(settings))
  handle(CHANNELS.saveSettings, (_, patch: unknown) => saveSettings(settings, patch))
  handle(CHANNELS.readSettingsPage, (_, key: unknown) => realms.readSettingsPage(places, key))
  handle(CHANNELS.setTaskLog, (_, key: unknown, path: unknown) => realms.setTaskLog(places, key, path))
  handle(CHANNELS.setGitMode, (_, key: unknown, mode: unknown) => realms.setGitMode(places, key, mode))
  handle(CHANNELS.showRecord, (_, key: unknown) => realms.showRecord(places, key))
  handle(CHANNELS.openFolder, () => realms.openFolder(places))
  handle(CHANNELS.addProject, (_, path: unknown) => realms.addProject(places, path))
  handle(CHANNELS.restoreRealm, (_, key: unknown) => realms.restoreRealm(places, key))
  handle(CHANNELS.installCommand, () => installCommand(places))
  handle(CHANNELS.readGithub, () => github.readGithub())
  handle(CHANNELS.startGithubLogin, () => github.startGithubLogin())
  handle(CHANNELS.openGithubLogin, () => github.openGithubLogin())
  handle(CHANNELS.awaitGithubLogin, () => github.awaitGithubLogin())
  handle(CHANNELS.cancelGithubLogin, () => github.cancelGithubLogin())
  handle(CHANNELS.readLibrary, () => library.readLibrary())
  handle(CHANNELS.addBook, (_, book: unknown) => library.addBook(book))
  handle(CHANNELS.setBookPage, (_, id: unknown, page: unknown) => library.setBookPage(id, page))
  handle(CHANNELS.finishBook, (_, id: unknown) => library.finishBook(id))
  handle(CHANNELS.removeBook, (_, id: unknown) => library.removeBook(id))
  handle(CHANNELS.readNotes, (_, key: unknown) => notes.readNotes(key))
  handle(CHANNELS.readNoteHistory, (_, key: unknown, id: unknown) => notes.readNoteHistory(key, id))
  handle(CHANNELS.readNoteVersion, (_, key: unknown, id: unknown, version: unknown) => notes.readNoteVersion(key, id, version))
  handle(CHANNELS.restoreNoteVersion, (_, key: unknown, id: unknown, version: unknown, stamp: unknown) => notes.restoreNoteVersion(key, id, version, stamp))
  handle(CHANNELS.attachNoteFile, (_, key: unknown, id: unknown, file: unknown) => notes.attachNoteFile(key, id, file))
  handle(CHANNELS.readNoteFile, (_, key: unknown, path: unknown) => notes.readNoteFile(key, path))
  handle(CHANNELS.downloadNoteFile, (_, key: unknown, path: unknown) => notes.downloadNoteFile(key, path))
  handle(CHANNELS.showNotes, (_, key: unknown) => notes.showNotes(key))
  handle(CHANNELS.exportNotes, (_, key: unknown) => notes.exportNotes(key))
  handle(CHANNELS.restoreNotes, (_, key: unknown) => notes.restoreNotes(key))
  handle(CHANNELS.openLink, (_, url: unknown) => notes.openLink(url))
  handle(CHANNELS.readBookmark, (_, url: unknown) => notes.readBookmark(url))
  handle(CHANNELS.readCanvas, (_, key: unknown) => notes.readCanvas(key))
  handle(CHANNELS.saveCanvas, (_, key: unknown, canvas: unknown, stamp: unknown) => notes.saveCanvas(key, canvas, stamp))
  handle(CHANNELS.readCalendar, (_, key: unknown) => calendar.readCalendar(key))
  handle(CHANNELS.saveCalendarEvent, (_, key: unknown, id: unknown, event: unknown) => calendar.saveCalendarEvent(key, id, event))
  handle(CHANNELS.removeCalendarEvent, (_, key: unknown, id: unknown) => calendar.removeCalendarEvent(key, id))
  handle(CHANNELS.readCalendarImport, (_, key: unknown) => calendar.readCalendarImport(key))
  handle(CHANNELS.importCalendarEvents, (_, key: unknown, items: unknown) => calendar.importCalendarEvents(key, items))
  handle(CHANNELS.exportCalendar, (_, key: unknown, name: unknown) => calendar.exportCalendar(key, name))
  handle(CHANNELS.createNote, (_, key: unknown, note: unknown) => notes.createNote(key, note))
  handle(CHANNELS.saveNote, (_, key: unknown, id: unknown, change: unknown, stamp: unknown) => notes.saveNote(key, id, change, stamp))
  handle(CHANNELS.archiveNote, (_, key: unknown, id: unknown, isArchived: unknown) => notes.archiveNote(key, id, isArchived))
  handle(CHANNELS.renameFolder, (_, key: unknown, from: unknown, to: unknown) => notes.renameFolder(key, from, to))
  handle(CHANNELS.deleteNote, (_, key: unknown, id: unknown) => notes.deleteNote(key, id))
  handle(CHANNELS.fileNoteQuests, (_, key: unknown, id: unknown, proposal: unknown) => notes.fileNoteQuests(key, id, proposal))
  handle(CHANNELS.draftNoteQuests, (_, key: unknown, id: unknown, ask: unknown) => brewquest.draftNoteQuests(key, id, ask))
  handle(CHANNELS.stopNoteDraft, (_, key: unknown) => brewquest.stopNoteDraft(key))
  handle(CHANNELS.readAcademy, (_, key: unknown) => academy.readAcademy(key))
  handle(CHANNELS.readAcademyModel, () => academy.readAcademyModel())
  handle(CHANNELS.readAcademyStandings, (_, key: unknown) => academy.readAcademyStandings(key))
  handle(CHANNELS.readAcademyLearning, (_, key: unknown) => learning.readAcademyLearning(key))
  handle(CHANNELS.setAcademyLearning, (_, key: unknown, to: unknown) => learning.setAcademyLearning(key, to))
  handle(CHANNELS.deleteAcademyOutcomes, (_, key: unknown, quest: unknown) => learning.deleteAcademyOutcomes(key, quest))
  handle(CHANNELS.setAsideAcademyOutcome, (_, key: unknown, quest: unknown) => learning.setAsideAcademyOutcome(key, quest))
  handle(CHANNELS.readAcademyRun, () => academy.readAcademyRun())
  handle(CHANNELS.readAcademyEvidence, (_, key: unknown, id: unknown) => academy.readAcademyEvidence(key, id))
  handle(CHANNELS.listAcademyQuests, (_, key: unknown) => academy.listAcademyQuests(key))
  handle(CHANNELS.previewAcademyImport, (_, key: unknown, questId: unknown, leaveOut: unknown) => academy.previewAcademyImport(key, questId, leaveOut))
  handle(CHANNELS.importAcademyQuest, (_, key: unknown, questId: unknown, leaveOut: unknown) => academy.importAcademyQuest(key, questId, leaveOut))
  handle(CHANNELS.addAcademyPractice, (_, key: unknown) => academy.addAcademyPractice(key))
  handle(CHANNELS.deleteAcademyEvidence, (_, key: unknown, evidenceId: unknown) => academy.deleteAcademyEvidence(key, evidenceId))
  handle(CHANNELS.exportAcademy, (_, key: unknown) => academy.exportAcademy(key))
  handle(CHANNELS.importAcademyResults, (_, key: unknown) => academy.importAcademyResults(key))
  handle(CHANNELS.draftAcademyLesson, (_, key: unknown, evidenceId: unknown) => academy.draftAcademyLesson(key, evidenceId))
  handle(CHANNELS.saveAcademyLesson, (_, key: unknown, id: unknown, version: unknown, fields: unknown) => academy.saveAcademyLesson(key, id, version, fields))
  handle(CHANNELS.reviewAcademyLesson, (_, key: unknown, id: unknown, version: unknown) => academy.reviewAcademyLesson(key, id, version))
  handle(CHANNELS.rejectAcademyLesson, (_, key: unknown, id: unknown, version: unknown) => academy.rejectAcademyLesson(key, id, version))
  handle(CHANNELS.redraftAcademyLesson, (_, key: unknown, id: unknown, version: unknown) => academy.redraftAcademyLesson(key, id, version))
  handle(CHANNELS.runAcademyComparison, (_, key: unknown, id: unknown, version: unknown, why: unknown) => academy.runAcademyComparison(key, id, version, why))
  handle(CHANNELS.stopAcademyRun, (_, runId: unknown) => academy.stopAcademyRun(runId))
  handle(CHANNELS.checkAcademyCleanup, (_, key: unknown) => academy.checkAcademyCleanup(key))
  handle(CHANNELS.approveAcademyRun, (_, key: unknown, runId: unknown, seen: unknown) => academy.approveAcademyRun(key, runId, seen))
  handle(CHANNELS.rollBackAcademy, (_, key: unknown, head: unknown) => academy.rollBackAcademy(key, head))
  handle(CHANNELS.readTeacide, (_, key: unknown) => teacide.readTeacide(key))
  handle(CHANNELS.addTeacideEvidence, (_, key: unknown, input: unknown) => teacide.addTeacideEvidence(key, input))
  handle(CHANNELS.captureTeacide, async (event, key: unknown, label: unknown) => {
    // The window that asked is the one captured, as it is drawn now.
    let bytes: Uint8Array
    try {
      bytes = (await event.sender.capturePage()).toPNG()
    } catch (err) {
      log.error(MESSAGES.captureTeacide, err)
      return { ok: false, error: { message: MESSAGES.captureTeacide } }
    }
    return teacide.addTeacideEvidence(key, { upload: { name: 'capture.png', type: 'image/png', bytes }, label, source: 'capture' })
  })
  handle(CHANNELS.removeTeacideEvidence, (_, key: unknown, id: unknown) => teacide.removeTeacideEvidence(key, id))
  handle(CHANNELS.runTeacideAudit, (_, key: unknown, setup: unknown) => teacide.runTeacideAudit(key, setup))
  handle(CHANNELS.stopTeacideAudit, (_, key: unknown) => teacide.stopTeacideAudit(key))
  handle(CHANNELS.decideTeacideFinding, (_, key: unknown, findingId: unknown, decision: unknown) => teacide.decideTeacideFinding(key, findingId, decision))
  handle(CHANNELS.sendTeacideFindings, (_, key: unknown) => teacide.sendTeacideFindings(key))
  handle(CHANNELS.takeOpened, () => reply(log, MESSAGES.openFolder, async () => takeOpened()))
  handle(CHANNELS.readChoices, (_, key: unknown, taskId: unknown) => tasks.readChoices(quests, key, taskId))
  handle(CHANNELS.setPriority, (_, key: unknown, taskId: unknown, priority: unknown) => tasks.setPriority(quests, key, taskId, priority))
  handle(CHANNELS.decideTaste, (_, key: unknown, taskId: unknown, index: unknown, choice: unknown) => taste.decideTaste(quests, key, taskId, index, choice))
  handle(CHANNELS.readTasteShots, (_, key: unknown, taskId: unknown, round: unknown) => taste.readTasteShots(quests, key, taskId, round))
  handle(CHANNELS.togglePlayNext, (_, key: unknown, taskId: unknown) => tasks.togglePlayNext(quests, key, taskId))
  handle(CHANNELS.fileQuest, (_, key: unknown, quest: unknown) => tasks.fileQuest(quests, key, quest))
  handle(CHANNELS.moveQuest, (_, key: unknown, taskId: unknown, parentIds: unknown) => tasks.moveQuest(quests, key, taskId, parentIds))
  handle(CHANNELS.sealQuest, (_, key: unknown, taskId: unknown, seal: unknown) => tasks.sealQuest(quests, key, taskId, seal))
  handle(CHANNELS.unsealQuest, (_, key: unknown, taskId: unknown) => tasks.unsealQuest(quests, key, taskId))
  handle(CHANNELS.removeQuest, (_, key: unknown, taskId: unknown) => tasks.removeQuest(quests, key, taskId))
  handle(CHANNELS.restoreQuest, (_, key: unknown, taskId: unknown) => tasks.restoreQuest(quests, key, taskId))
  handle(CHANNELS.editQuest, (_, key: unknown, taskId: unknown, edit: unknown) => tasks.editQuest(quests, key, taskId, edit))
  handle(CHANNELS.setActiveSaga, (_, key: unknown, taskId: unknown) => tasks.setActiveSaga(quests, key, taskId))
  handle(CHANNELS.setTimeBudget, (_, key: unknown, budget: unknown) => live.setTimeBudget(quests, key, budget))
  handle(CHANNELS.readPlan, () => readPlan(quests))
  handle(CHANNELS.changePlan, (_, key: unknown, change: unknown) => changePlan(quests, key, change))
  handle(CHANNELS.readLive, (_, key: unknown) => live.readLive(quests, key))
  handle(CHANNELS.readQuestFacts, (_, key: unknown, taskId: unknown) => readQuestFacts(quests, key, taskId))
  handle(CHANNELS.switchBranch, (_, key: unknown) => live.switchBranch(quests, key))
  handle(CHANNELS.readBranches, (_, key) => branches.readBranches(quests, key))
  handle(CHANNELS.readBranch, (_, key, id, target) => branches.readBranch(quests, key, id, target))
  handle(CHANNELS.readMergeWorkspace, (_, key, id) => branches.readMergeWorkspace(quests, key, id))
  handle(CHANNELS.prepareMerge, (_, key, request) => branches.prepareMerge(branchActions, key, request))
  handle(CHANNELS.resolveMergeFile, (_, key, request) => branches.resolveMergeFile(branchActions, key, request))
  handle(CHANNELS.restoreConflict, (_, key, request) => branches.restoreConflict(branchActions, key, request))
  handle(CHANNELS.completeMerge, (_, key, request) => branches.completeMerge(branchActions, key, request))
  handle(CHANNELS.abandonMerge, (_, key, id) => branches.abandonMerge(branchActions, key, id))
  handle(CHANNELS.runMergeChecks, (_, key, request) => runMergeChecks(branchActions, key, request))
  handle(CHANNELS.cancelMergeChecks, (_, key, id) => cancelMergeChecks(branchActions, key, id))
  handle(CHANNELS.openMergeFolder, (_, key, id) => branches.openMergeFolder(branchActions, key, id))
  handle(CHANNELS.showBranchFolder, (_, key) => branches.showBranchFolder(branchActions, key))
  handle(CHANNELS.commitBranchFiles, (_, key, request) => commitBranchFiles(branchActions, key, request))
  handle(CHANNELS.readPush, (_, key, id, remote) => readPush(quests, key, id, remote))
  handle(CHANNELS.pushMerge, (_, key, request) => pushMerge(branchActions, key, request))
  handle(CHANNELS.readFolderSpace, (_, key) => space.readFolderSpace(quests, key))
  handle(CHANNELS.freeFolderSpace, (_, key, paths) => space.freeFolderSpace(quests, key, paths))
  handle(CHANNELS.removeTaskFolder, (_, key, id) => space.removeTaskFolder(quests, key, id))
  handle(CHANNELS.checkStart, (_, key: unknown, taskId: unknown) => setOut.checkStart(quests, key, taskId))
  handle(CHANNELS.startQuest, (_, key: unknown, taskId: unknown, platform: unknown) => setOut.startQuest(quests, key, taskId, platform))
  handle(CHANNELS.openClaude, (_, key: unknown, taskId?: unknown, isInside?: unknown) => setOut.openClaude(quests, key, taskId, isInside))
  handle(CHANNELS.continueIn, (_, key: unknown, taskId: unknown, platform: unknown) => setOut.continueIn(quests, key, taskId, platform))
  handle(CHANNELS.notYet, (_, key: unknown, taskId: unknown) => finish.notYet(quests, key, taskId))
  handle(CHANNELS.finishQuest, (_, key: unknown, taskId: unknown, actual: unknown, logPath: unknown) => finish.finishQuest(quests, key, taskId, actual, logPath))
  handle(CHANNELS.retryTaskLog, (_, key: unknown, taskId: unknown, path: unknown) => finish.retryTaskLog(quests, key, taskId, path))
  handle(CHANNELS.putBackQuest, (_, key: unknown, taskId: unknown, seal: unknown) => back.putBackQuest(quests, key, taskId, seal))
  handle(CHANNELS.putBackNow, (_, key: unknown, taskId: unknown) => back.putBackNow(quests, key, taskId))
  handle(CHANNELS.copyText, (_, text: unknown) => setOut.copyText(quests, text))
  handle(CHANNELS.readHelpers, () => helpers.readHelpers())
  handle(CHANNELS.sendHelper, (_, key: unknown, helper: unknown, order: unknown) => helpers.sendHelper(key, helper, order))
  handle(CHANNELS.concileMerge, (_, key: unknown, helper: unknown, operationId: unknown) => helpers.concileMerge(key, helper, operationId))
  handle(CHANNELS.answerHelper, (_, helper: unknown, asked: unknown, answer: unknown) => helpers.answerHelper(helper, asked, answer))
  handle(CHANNELS.stopHelper, (_, helper: unknown) => helpers.stopHelper(helper))
  handle(CHANNELS.readChat, (_, key: unknown) => chat.readChat(key))
  handle(CHANNELS.pickBrain, (_, key: unknown, brain: unknown) => chat.pickBrain(key, brain))
  handle(CHANNELS.readMinds, () => reply(log, MESSAGES.readMinds, readMinds))
  handle(CHANNELS.warmChat, (_, key: unknown) => chat.warm(key))
  handle(CHANNELS.sayInChat, (_, key: unknown, text: unknown, to: unknown, more: unknown) => chat.say(key, text, to, more))
  handle(CHANNELS.takeBack, (_, key: unknown, waiting: unknown) => chat.takeBack(key, waiting))
  handle(CHANNELS.stopAnswer, (_, key: unknown) => chat.stopAnswer(key))
  handle(CHANNELS.doCard, (_, key: unknown, card: unknown, on: unknown) => chat.doCard(key, card, on))
  handle(CHANNELS.dropCard, (_, key: unknown, card: unknown) => chat.dropCard(key, card))
  handle(CHANNELS.readMemories, (_, key: unknown) => chat.readMemories(key))
  handle(CHANNELS.forgetMemory, (_, key: unknown, helper: unknown, id: unknown) => chat.forgetMemory(key, helper, id))
  handle(CHANNELS.clearChat, (_, key: unknown) => chat.clearChat(key))
  handle(CHANNELS.readPlace, (_, place: unknown) => files.readPlace(place))
  handle(CHANNELS.readFolder, (_, place: unknown, path: unknown) => files.readFolder(place, path))
  handle(CHANNELS.readFile, (_, place: unknown, path: unknown) => files.readFile(place, path))
  handle(CHANNELS.tellUnsaved, (_, names: unknown, isAnswer: unknown) => {
    leaving.heard(Array.isArray(names) ? names.filter(name => typeof name === 'string') : [], isAnswer === true)

    return { ok: true, data: null }
  })
  handle(CHANNELS.readStamps, (_, place: unknown, paths: unknown) => files.readStamps(place, paths))
  handle(CHANNELS.rewrite, (_, key: unknown, ask: unknown) => rewriting.rewrite(key, ask))
  handle(CHANNELS.stopRewrite, () => rewriting.stopRewrite())
  handle(CHANNELS.firstThere, (_, place: unknown, choices: unknown) => files.firstThere(place, choices))
  handle(CHANNELS.saveFile, (_, place: unknown, path: unknown, text: unknown, stamp: unknown) => files.saveFile(place, path, text, stamp))
  handle(CHANNELS.makeFile, (_, place: unknown, path: unknown, kind: unknown) => files.makeFile(place, path, kind))
  handle(CHANNELS.moveFile, (_, place: unknown, from: unknown, to: unknown) => files.moveFile(place, from, to))
  handle(CHANNELS.trashFile, (_, place: unknown, path: unknown) => files.trashFile(place, path))
  handle(CHANNELS.showFile, (_, place: unknown, path: unknown, how: unknown) => files.showFile(place, path, how))
  handle(CHANNELS.listFiles, (_, place: unknown) => files.listFiles(place))
  handle(CHANNELS.searchFiles, (_, place: unknown, ask: unknown) => files.searchFiles(place, ask))
  handle(CHANNELS.runCells, (_, place: unknown, path: unknown, runs: unknown) => kernels.runCells(place, path, runs))
  handle(CHANNELS.interruptKernel, (_, place: unknown, path: unknown) => kernels.interruptKernel(place, path))
  handle(CHANNELS.stopKernel, (_, place: unknown, path: unknown) => kernels.stopKernel(place, path))
  handle(CHANNELS.readKernels, () => kernels.readKernels())
  handle(CHANNELS.readChanges, (_, place: unknown) => files.readChanges(place))
  handle(CHANNELS.readSides, (_, place: unknown, path: unknown, from: unknown) => files.readSides(place, path, from))
  handle(CHANNELS.readShells, () => terminals.readShells())
  handle(CHANNELS.readTerminals, () => terminals.readTerminals())
  handle(CHANNELS.openTerminal, (_, key: unknown, ask: unknown) => terminals.openTerminal(key, ask))
  handle(CHANNELS.readTerminal, (_, id: unknown, seq: unknown) => terminals.readTerminal(id, seq))
  handle(CHANNELS.typeInTerminal, (_, id: unknown, text: unknown) => terminals.typeInTerminal(id, text))
  handle(CHANNELS.tellSession, (_, id: unknown, text: unknown) => terminals.tellSession(id, text))
  handle(CHANNELS.pauseSession, (_, id: unknown) => terminals.pauseSession(id))
  handle(CHANNELS.sizeTerminal, (_, id: unknown, columns: unknown, rows: unknown) => terminals.sizeTerminal(id, columns, rows))
  handle(CHANNELS.closeTerminal, (_, id: unknown, isSure: unknown) => terminals.closeTerminal(id, isSure))
  ipcMain.on(CHANNELS.log, (_, level: unknown, text: unknown) => {
    const line = `window: ${String(text)}`
    if (level === 'warn') log.warn(line)
    else log.error(line)
  })
}

const askWindow = async (options: Electron.MessageBoxOptions): Promise<number> => {
  const [window] = BrowserWindow.getAllWindows()
  const { response } = window === undefined ? await dialog.showMessageBox(options) : await dialog.showMessageBox(window, options)

  return response
}

const leaving = createLeaving({
  saveAll: isEvery => everyWindow(CHANNELS.saveAll, isEvery),
  ask: async names => {
    const answers = ['save', 'drop', 'stay'] as const
    const picked = await askWindow({ type: 'warning', message: MESSAGES.unsavedFiles(names.length), detail: MESSAGES.unsavedDetail(names.join(', ')), buttons: [MESSAGES.saveAndGo, MESSAGES.dropAndGo, MESSAGES.keepOpen], defaultId: 0, cancelId: 2 })

    return answers[picked] ?? 'stay'
  },
  tellUnsaved: async names => void (await askWindow({ type: 'error', message: MESSAGES.notSaved(names.join(', ')), buttons: [MESSAGES.keepOpen] })),
})

// Unsaved files are settled first: they go with the window, on every system.
// Quitting ends every terminal, so one with work in it is asked about next.
// On a Mac a closed window leaves the app, and its terminals, running.
let mayLeave = false
let isAsking = false
const holdForWork = (event: { preventDefault: () => void }, again: () => void) => {
  const endsTerminals = isWindows || isLeaving
  const isHeld = leaving.hasUnsaved() || (endsTerminals && (terminals.hasOpen() || kernels.hasOpen()))
  if (mayLeave || !isHeld) return
  event.preventDefault()
  // A second click on close while the first is being asked about.
  if (isAsking) return
  isAsking = true
  const settle = async () => {
    if (!(await leaving.mayGo())) {
      isLeaving = false

      return
    }
    const running = endsTerminals ? await terminals.working() : []
    const cells = endsTerminals ? kernels.working() : []
    if (running.length + cells.length > 0) {
      const response = await askWindow({ type: 'warning' as const, message: running.length > 0 ? MESSAGES.quitTerminals(running.length) : MESSAGES.quitNotebooks(cells.length), detail: MESSAGES.quitTerminalsDetail([...new Set([...running, ...cells])].join(', ')), buttons: [MESSAGES.quitAnyway, MESSAGES.keepOpen], defaultId: 1, cancelId: 1 })
      if (response !== 0) {
        isLeaving = false

        return
      }
    }
    mayLeave = true
    if (endsTerminals) {
      terminals.endAll()
      kernels.endAll()
    }
    again()
  }
  settle()
    .catch(err => log.error('asking what to do with open work failed', err))
    .finally(() => {
      isAsking = false
    })
}
let isLeaving = false

// Given after an update restart, so the window comes back where it was, and
// stays behind what you're using when you weren't using it.
const openWindow = async (restored?: Restored): Promise<BrowserWindow> => {
  const window = new BrowserWindow({
    ...WINDOW,
    ...restored?.bounds,
    ...windowChrome,
    show: false,
    title: 'Queue-tea',
    webPreferences: { preload: join(__dirname, '../preload/preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, plugins: true },
  })
  window.once('ready-to-show', () => (restored?.isInFront === false ? window.showInactive() : window.show()))
  window.on('close', event => holdForWork(event, () => window.close()))
  window.once('closed', () => {
    isWindowListening = false
    // Its files went with it; the next window is asked about again.
    leaving.heard([], false)
    mayLeave = false
  })
  // Nothing inside the app navigates away from it.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  window.webContents.on('render-process-gone', (_, details) => log.error(`the window's process ended: ${details.reason}`))

  const devServer = process.env.ELECTRON_RENDERER_URL
  if (devServer !== undefined) await window.loadURL(devServer)
  else await window.loadFile(join(__dirname, '../renderer/index.html'), { hash: restored?.hash })

  return window
}

// What a link or a notification brought, until the window is there to hear it.
// A link that launches the app arrives before there is a window at all.
let inbox: Opened[] = []
let isWindowListening = false

const takeOpened = (): Opened[] => {
  isWindowListening = true
  const taken = inbox
  inbox = []

  return taken
}

const bringForward = async (): Promise<void> => {
  if (!app.isReady()) return
  const [window] = BrowserWindow.getAllWindows()
  if (window === undefined) await openWindow()
  else window.show()
  app.focus({ steal: true })
}

const deliver = (opened: Opened) => {
  const [window] = BrowserWindow.getAllWindows()
  if (isWindowListening && window !== undefined) window.webContents.send(CHANNELS.opened, opened)
  else inbox.push(opened)
  bringForward().catch(err => log.error('bringing the window forward failed', err))
}

// Before it's ready, so a link that launches the app isn't lost.
app.on('open-url', (event, url) => {
  event.preventDefault()
  openedFromUrl(places, url)
    .then(deliver)
    .catch(err => log.error('opening a link failed', err))
})

// Held on to, or the click never comes back.
const shown = new Set<Notification>()

// Pressing it opens the realm it is about.
const notify = (body: string, realm: string) => {
  if (!Notification.isSupported()) return
  const notification = new Notification({ title: app.getName(), body })
  shown.add(notification)
  notification.on('click', () => {
    shown.delete(notification)
    deliver({ kind: 'judgement', key: realm })
  })
  notification.on('close', () => shown.delete(notification))
  notification.show()
}

const checkJudgements = judgementWatch({ scan: () => scanRecords(host, home, log), isAway: () => BrowserWindow.getFocusedWindow() === null, notify: asked => notify(MESSAGES.judgement(asked.title), asked.key), log })

const tellWindows = () => {
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send(CHANNELS.changed)
  void checkJudgements()
  void learning.look()
  void readdir(join(home, '.queue-tea/chat')).then(names => chat.lookAgain(names.filter(name => name.endsWith('.json')).map(name => name.slice(0, -5))), () => {})
}

const sendMenu = (item: MenuItem) => (BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0])?.webContents.send(CHANNELS.menu, item)

// The bundle this app runs from: an install swaps a new one in under it.
const bundle = resolve(app.getPath('exe'), '../../..')
const restartFile = join(app.getPath('userData'), RESTART_FILE)

// On Windows a ready build waits here as an installer; the running app can't be swapped under it.
const isWindows = process.platform === 'win32'
const staged = join(updateFolder(), 'staged')

const restart = async (isInFront: boolean) => {
  const [window] = BrowserWindow.getAllWindows()
  const restored: Restored = window === undefined ? null : { hash: new URL(window.webContents.getURL()).hash, bounds: window.getBounds(), isInFront }
  await host.write(restartFile, JSON.stringify(restored))
  if (isWindows) {
    await startApart(windowsInstallArgv(join(staged, STAGED_SETUP)))
  } else {
    const relaunched = await host.run(relaunchArgv(process.pid, bundle, isInFront))
    if (relaunched.exitCode !== 0) throw new Error(relaunched.stderr)
  }
  app.exit(0)
}

const askRestart = async (version: string): Promise<boolean> => {
  const options = { type: 'info' as const, message: UPDATE_TEXT.ready(version), detail: UPDATE_TEXT.detail, buttons: [UPDATE_TEXT.restartNow, UPDATE_TEXT.later], defaultId: 0, cancelId: 1 }
  const [window] = BrowserWindow.getAllWindows()
  const { response } = window === undefined ? await dialog.showMessageBox(options) : await dialog.showMessageBox(window, options)

  return response === 0
}

const isUpdateBusy = async () => {
  // A restart would end a helper's order half done.
  if (leaving.hasUnsaved() || callsRunning > 0 || helpers.isBusy() || brewquest.isBusy() || chat.isBusy() || rewriting.isBusy() || teacide.isBusy() || academy.isBusy() || kernels.working().length > 0 || (terminals.hasOpen() && (await terminals.working()).length > 0)) return true
  const [window] = BrowserWindow.getAllWindows()

  return window !== undefined && (await window.webContents.executeJavaScript(BUSY_PROBE)) === true
}
const runningBuild = { version: app.getVersion(), commit: QUEUE_TEA_SOURCE.commit }
const stagedBuild = async () => {
  const file = join(staged, 'version.json')
  if (!(await host.exists(file)) || !(await host.exists(join(staged, STAGED_SETUP)))) return null
  const version = versionOfStaged(await host.read(file))
  if (version === null) return null
  const commit = commitOfProvenance(await host.read(join(staged, 'provenance.json')))
  return { version, commit }
}
const installedBuild = async () => {
  if (isWindows) return stagedBuild()
  const version = versionOfPlist(await host.read(join(bundle, 'Contents/Info.plist')))
  if (version === null) return null
  const file = join(bundle, 'Contents/Resources/provenance.json')
  const commit = await host.exists(file) ? commitOfProvenance(await host.read(file)) : null
  return { version, commit }
}
const updates = updateService({ running: runningBuild, repository: QUEUE_TEA_SOURCE.repository, enabled: app.isPackaged && flavor === 'prod',
  tools: app.isPackaged ? join(process.resourcesPath, 'update-tools') : resolve(__dirname, '../../tools'),
  offersPulledMain: isWindows, isBusy: isUpdateBusy, installed: installedBuild, restart: () => restart(true), log })
const checkUpdate = updateWatch({
  running: runningBuild,
  installed: async () => { const state = await updates.read(); return state.canRestart ? state.installed : null },
  isAway: () => BrowserWindow.getFocusedWindow() === null,
  isBusy: isUpdateBusy,
  ask: askRestart,
  restart,
  log,
})

// Read once, after an update restart; any other launch has no file.
const takeRestored = async (): Promise<Restored | undefined> => {
  if (!(await host.exists(restartFile))) return undefined
  try {
    return restoredOf(await host.read(restartFile))
  } catch (err) {
    log.error('reading where the window was before the update failed', err)

    return undefined
  } finally {
    await host.remove(restartFile)
  }
}

const start = async () => {
  protocol.handle(NOTE_FILE_SCHEME, request => {
    const url = URL.parse(request.url)

    return url?.hostname === 'folder' ? placeFileResponse(url, files) : noteFileResponse(request.url, notes)
  })
  serveEngine()
  Menu.setApplicationMenu(Menu.buildFromTemplate(appMenu(app.getName(), flavor === 'dev', process.platform === 'darwin', sendMenu)))
  const restored = await takeRestored()
  // Closed before the restart: it stays closed until the Dock icon opens it.
  if (restored !== null) await openWindow(restored)
  await checkJudgements()
  try {
    await watchFolders([projectsFolder(home), sessionsFolder(home)], tellWindows, { settleMs: WATCH_SETTLE_MS, sweepMs: SWEEP_MS, log })
  } catch (err) {
    log.error("watching ~/.queue-tea failed, so changes show when the app is reopened", err)
  }
  setInterval(tellWindows, STALE_CHECK_MS)
  lookAndSort()
  setInterval(lookAndSort, OUTCOMES.lookMs)
  // Only a packaged app has a bundle that an install replaces.
  if (app.isPackaged && flavor === 'prod') {
    // Once the waiting installer has put its build in, it's spent.
    if (isWindows && (await stagedBuild().catch(() => null))?.commit === runningBuild.commit) void clearStaged(staged).catch(err => log.error('clearing the installed update failed', err))
    setInterval(() => void checkUpdate(), UPDATE_CHECK_MS)
  }
}

app
  .whenReady()
  .then(start)
  .catch(err => {
    // The logger may be the thing that failed, so this one goes straight down.
    appendFileSync(logFile, `${String(err)}\n`)
    app.quit()
  })

// A sign-in doesn't outlive the app.
app.on('before-quit', event => {
  isLeaving = true
  holdForWork(event, () => app.quit())
  if (event.defaultPrevented) return
  stopProcesses()
  github.stopGithubLogin()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) openWindow().catch(err => log.error('opening a window failed', err))
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
