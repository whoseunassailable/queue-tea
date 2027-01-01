import { contextBridge, ipcRenderer } from 'electron'

import { CHANNELS } from '../shared/engine_api'
import type { EngineApi } from '../shared/engine_api'

// The window reaches main through this one object and nothing else.
const engine: EngineApi = {
  onMac: process.platform === 'darwin',
  readAppUpdate: () => ipcRenderer.invoke(CHANNELS.readAppUpdate),
  applyAppUpdate: () => ipcRenderer.invoke(CHANNELS.applyAppUpdate),
  listProjects: () => ipcRenderer.invoke(CHANNELS.listProjects),
  readProject: key => ipcRenderer.invoke(CHANNELS.readProject, key),
  readGame: () => ipcRenderer.invoke(CHANNELS.readGame),
  readHoard: () => ipcRenderer.invoke(CHANNELS.readHoard),
  readChronicle: (scope, day) => ipcRenderer.invoke(CHANNELS.readChronicle, scope, day),
  readMana: (key, scope) => ipcRenderer.invoke(CHANNELS.readMana, key, scope),
  readDesigns: key => ipcRenderer.invoke(CHANNELS.readDesigns, key),
  readDesignVersion: (key, folder) => ipcRenderer.invoke(CHANNELS.readDesignVersion, key, folder),
  readDesign: (key, folder, id) => ipcRenderer.invoke(CHANNELS.readDesign, key, folder, id),
  saveDesign: (key, folder, id, scene, stamp) => ipcRenderer.invoke(CHANNELS.saveDesign, key, folder, id, scene, stamp),
  saveDesignCopy: (key, folder, id, scene) => ipcRenderer.invoke(CHANNELS.saveDesignCopy, key, folder, id, scene),
  restoreDesignFile: (key, folder, file) => ipcRenderer.invoke(CHANNELS.restoreDesignFile, key, folder, file),
  addDesignComment: (key, folder, comment) => ipcRenderer.invoke(CHANNELS.addDesignComment, key, folder, comment),
  setDesignComment: (key, folder, id, isResolved) => ipcRenderer.invoke(CHANNELS.setDesignComment, key, folder, id, isResolved),
  sendDesignComments: (key, folder, next) => ipcRenderer.invoke(CHANNELS.sendDesignComments, key, folder, next),
  setDesignApproval: (key, folder, isApproved) => ipcRenderer.invoke(CHANNELS.setDesignApproval, key, folder, isApproved),
  showDesigns: key => ipcRenderer.invoke(CHANNELS.showDesigns, key),
  readSettings: () => ipcRenderer.invoke(CHANNELS.readSettings),
  saveSettings: patch => ipcRenderer.invoke(CHANNELS.saveSettings, patch),
  readSettingsPage: key => ipcRenderer.invoke(CHANNELS.readSettingsPage, key),
  setTaskLog: (key, path) => ipcRenderer.invoke(CHANNELS.setTaskLog, key, path),
  setGitMode: (key, mode) => ipcRenderer.invoke(CHANNELS.setGitMode, key, mode),
  showRecord: key => ipcRenderer.invoke(CHANNELS.showRecord, key),
  openFolder: () => ipcRenderer.invoke(CHANNELS.openFolder),
  addProject: path => ipcRenderer.invoke(CHANNELS.addProject, path),
  restoreRealm: key => ipcRenderer.invoke(CHANNELS.restoreRealm, key),
  installCommand: () => ipcRenderer.invoke(CHANNELS.installCommand),
  readGithub: () => ipcRenderer.invoke(CHANNELS.readGithub),
  startGithubLogin: () => ipcRenderer.invoke(CHANNELS.startGithubLogin),
  openGithubLogin: () => ipcRenderer.invoke(CHANNELS.openGithubLogin),
  awaitGithubLogin: () => ipcRenderer.invoke(CHANNELS.awaitGithubLogin),
  cancelGithubLogin: () => ipcRenderer.invoke(CHANNELS.cancelGithubLogin),
  readLibrary: () => ipcRenderer.invoke(CHANNELS.readLibrary),
  addBook: book => ipcRenderer.invoke(CHANNELS.addBook, book),
  setBookPage: (id, page) => ipcRenderer.invoke(CHANNELS.setBookPage, id, page),
  finishBook: id => ipcRenderer.invoke(CHANNELS.finishBook, id),
  removeBook: id => ipcRenderer.invoke(CHANNELS.removeBook, id),
  readNotes: key => ipcRenderer.invoke(CHANNELS.readNotes, key),
  readNoteHistory: (key, id) => ipcRenderer.invoke(CHANNELS.readNoteHistory, key, id),
  readNoteVersion: (key, id, version) => ipcRenderer.invoke(CHANNELS.readNoteVersion, key, id, version),
  restoreNoteVersion: (key, id, version, stamp) => ipcRenderer.invoke(CHANNELS.restoreNoteVersion, key, id, version, stamp),
  attachNoteFile: (key, id, file) => ipcRenderer.invoke(CHANNELS.attachNoteFile, key, id, file),
  readNoteFile: (key, path) => ipcRenderer.invoke(CHANNELS.readNoteFile, key, path),
  downloadNoteFile: (key, path) => ipcRenderer.invoke(CHANNELS.downloadNoteFile, key, path),
  showNotes: key => ipcRenderer.invoke(CHANNELS.showNotes, key),
  exportNotes: key => ipcRenderer.invoke(CHANNELS.exportNotes, key),
  restoreNotes: key => ipcRenderer.invoke(CHANNELS.restoreNotes, key),
  openLink: url => ipcRenderer.invoke(CHANNELS.openLink, url),
  readBookmark: url => ipcRenderer.invoke(CHANNELS.readBookmark, url),
  readCanvas: key => ipcRenderer.invoke(CHANNELS.readCanvas, key),
  saveCanvas: (key, canvas, stamp) => ipcRenderer.invoke(CHANNELS.saveCanvas, key, canvas, stamp),
  readCalendar: key => ipcRenderer.invoke(CHANNELS.readCalendar, key),
  saveCalendarEvent: (key, id, event) => ipcRenderer.invoke(CHANNELS.saveCalendarEvent, key, id, event),
  removeCalendarEvent: (key, id) => ipcRenderer.invoke(CHANNELS.removeCalendarEvent, key, id),
  readCalendarImport: key => ipcRenderer.invoke(CHANNELS.readCalendarImport, key),
  importCalendarEvents: (key, items) => ipcRenderer.invoke(CHANNELS.importCalendarEvents, key, items),
  exportCalendar: (key, name) => ipcRenderer.invoke(CHANNELS.exportCalendar, key, name),
  createNote: (key, note) => ipcRenderer.invoke(CHANNELS.createNote, key, note),
  saveNote: (key, id, change, stamp) => ipcRenderer.invoke(CHANNELS.saveNote, key, id, change, stamp),
  archiveNote: (key, id, isArchived) => ipcRenderer.invoke(CHANNELS.archiveNote, key, id, isArchived),
  renameFolder: (key, from, to) => ipcRenderer.invoke(CHANNELS.renameFolder, key, from, to),
  deleteNote: (key, id) => ipcRenderer.invoke(CHANNELS.deleteNote, key, id),
  draftNoteQuests: (key, id, ask) => ipcRenderer.invoke(CHANNELS.draftNoteQuests, key, id, ask),
  stopNoteDraft: key => ipcRenderer.invoke(CHANNELS.stopNoteDraft, key),
  onBrewing: listener => {
    const heard = (_: unknown, progress: Parameters<typeof listener>[0]) => listener(progress)
    ipcRenderer.on(CHANNELS.brewing, heard)

    return () => ipcRenderer.off(CHANNELS.brewing, heard)
  },
  readAcademy: key => ipcRenderer.invoke(CHANNELS.readAcademy, key),
  readAcademyModel: () => ipcRenderer.invoke(CHANNELS.readAcademyModel),
  readAcademyStandings: key => ipcRenderer.invoke(CHANNELS.readAcademyStandings, key),
  readAcademyLearning: key => ipcRenderer.invoke(CHANNELS.readAcademyLearning, key),
  setAcademyLearning: (key, to) => ipcRenderer.invoke(CHANNELS.setAcademyLearning, key, to),
  deleteAcademyOutcomes: (key, quest) => ipcRenderer.invoke(CHANNELS.deleteAcademyOutcomes, key, quest),
  setAsideAcademyOutcome: (key, quest) => ipcRenderer.invoke(CHANNELS.setAsideAcademyOutcome, key, quest),
  readAcademyRun: () => ipcRenderer.invoke(CHANNELS.readAcademyRun),
  readAcademyEvidence: (key, id) => ipcRenderer.invoke(CHANNELS.readAcademyEvidence, key, id),
  listAcademyQuests: key => ipcRenderer.invoke(CHANNELS.listAcademyQuests, key),
  previewAcademyImport: (key, questId, leaveOut) => ipcRenderer.invoke(CHANNELS.previewAcademyImport, key, questId, leaveOut),
  importAcademyQuest: (key, questId, leaveOut) => ipcRenderer.invoke(CHANNELS.importAcademyQuest, key, questId, leaveOut),
  addAcademyPractice: key => ipcRenderer.invoke(CHANNELS.addAcademyPractice, key),
  deleteAcademyEvidence: (key, evidenceId) => ipcRenderer.invoke(CHANNELS.deleteAcademyEvidence, key, evidenceId),
  exportAcademy: key => ipcRenderer.invoke(CHANNELS.exportAcademy, key),
  importAcademyResults: key => ipcRenderer.invoke(CHANNELS.importAcademyResults, key),
  draftAcademyLesson: (key, evidenceId) => ipcRenderer.invoke(CHANNELS.draftAcademyLesson, key, evidenceId),
  saveAcademyLesson: (key, id, version, fields) => ipcRenderer.invoke(CHANNELS.saveAcademyLesson, key, id, version, fields),
  reviewAcademyLesson: (key, id, version) => ipcRenderer.invoke(CHANNELS.reviewAcademyLesson, key, id, version),
  rejectAcademyLesson: (key, id, version) => ipcRenderer.invoke(CHANNELS.rejectAcademyLesson, key, id, version),
  redraftAcademyLesson: (key, id, version) => ipcRenderer.invoke(CHANNELS.redraftAcademyLesson, key, id, version),
  runAcademyComparison: (key, id, version, why) => ipcRenderer.invoke(CHANNELS.runAcademyComparison, key, id, version, why),
  stopAcademyRun: runId => ipcRenderer.invoke(CHANNELS.stopAcademyRun, runId),
  checkAcademyCleanup: key => ipcRenderer.invoke(CHANNELS.checkAcademyCleanup, key),
  approveAcademyRun: (key, runId, seen) => ipcRenderer.invoke(CHANNELS.approveAcademyRun, key, runId, seen),
  rollBackAcademy: (key, head) => ipcRenderer.invoke(CHANNELS.rollBackAcademy, key, head),
  onAcademyRun: listener => {
    const heard = (_: unknown, live: Parameters<typeof listener>[0]) => listener(live)
    ipcRenderer.on(CHANNELS.academyRun, heard)

    return () => ipcRenderer.off(CHANNELS.academyRun, heard)
  },
  readTeacide: key => ipcRenderer.invoke(CHANNELS.readTeacide, key),
  addTeacideEvidence: (key, input) => ipcRenderer.invoke(CHANNELS.addTeacideEvidence, key, input),
  captureTeacide: (key, label) => ipcRenderer.invoke(CHANNELS.captureTeacide, key, label),
  removeTeacideEvidence: (key, id) => ipcRenderer.invoke(CHANNELS.removeTeacideEvidence, key, id),
  runTeacideAudit: (key, setup) => ipcRenderer.invoke(CHANNELS.runTeacideAudit, key, setup),
  stopTeacideAudit: key => ipcRenderer.invoke(CHANNELS.stopTeacideAudit, key),
  onAuditing: listener => {
    const heard = (_: unknown, progress: Parameters<typeof listener>[0]) => listener(progress)
    ipcRenderer.on(CHANNELS.auditing, heard)

    return () => ipcRenderer.off(CHANNELS.auditing, heard)
  },
  decideTeacideFinding: (key, findingId, decision) => ipcRenderer.invoke(CHANNELS.decideTeacideFinding, key, findingId, decision),
  sendTeacideFindings: key => ipcRenderer.invoke(CHANNELS.sendTeacideFindings, key),
  fileNoteQuests: (key, id, proposal) => ipcRenderer.invoke(CHANNELS.fileNoteQuests, key, id, proposal),
  takeOpened: () => ipcRenderer.invoke(CHANNELS.takeOpened),
  readChoices: (key, taskId) => ipcRenderer.invoke(CHANNELS.readChoices, key, taskId),
  setPriority: (key, taskId, priority) => ipcRenderer.invoke(CHANNELS.setPriority, key, taskId, priority),
  decideTaste: (key, taskId, index, choice) => ipcRenderer.invoke(CHANNELS.decideTaste, key, taskId, index, choice),
  readTasteShots: (key, taskId, round) => ipcRenderer.invoke(CHANNELS.readTasteShots, key, taskId, round),
  togglePlayNext: (key, taskId) => ipcRenderer.invoke(CHANNELS.togglePlayNext, key, taskId),
  fileQuest: (key, quest) => ipcRenderer.invoke(CHANNELS.fileQuest, key, quest),
  moveQuest: (key, taskId, parentIds) => ipcRenderer.invoke(CHANNELS.moveQuest, key, taskId, parentIds),
  sealQuest: (key, taskId, seal) => ipcRenderer.invoke(CHANNELS.sealQuest, key, taskId, seal),
  unsealQuest: (key, taskId) => ipcRenderer.invoke(CHANNELS.unsealQuest, key, taskId),
  removeQuest: (key, taskId) => ipcRenderer.invoke(CHANNELS.removeQuest, key, taskId),
  restoreQuest: (key, taskId) => ipcRenderer.invoke(CHANNELS.restoreQuest, key, taskId),
  editQuest: (key, taskId, edit) => ipcRenderer.invoke(CHANNELS.editQuest, key, taskId, edit),
  setActiveSaga: (key, taskId) => ipcRenderer.invoke(CHANNELS.setActiveSaga, key, taskId),
  setTimeBudget: (key, budget) => ipcRenderer.invoke(CHANNELS.setTimeBudget, key, budget),
  readPlan: () => ipcRenderer.invoke(CHANNELS.readPlan),
  changePlan: (key, change) => ipcRenderer.invoke(CHANNELS.changePlan, key, change),
  readLive: key => ipcRenderer.invoke(CHANNELS.readLive, key),
  readQuestFacts: (key, taskId) => ipcRenderer.invoke(CHANNELS.readQuestFacts, key, taskId),
  switchBranch: key => ipcRenderer.invoke(CHANNELS.switchBranch, key),
  readBranches: (key) => ipcRenderer.invoke(CHANNELS.readBranches, key),
  readBranch: (key, taskId, target) => ipcRenderer.invoke(CHANNELS.readBranch, key, taskId, target),
  readMergeWorkspace: (key, operationId) => ipcRenderer.invoke(CHANNELS.readMergeWorkspace, key, operationId),
  prepareMerge: (key, request) => ipcRenderer.invoke(CHANNELS.prepareMerge, key, request),
  resolveMergeFile: (key, request) => ipcRenderer.invoke(CHANNELS.resolveMergeFile, key, request),
  restoreConflict: (key, request) => ipcRenderer.invoke(CHANNELS.restoreConflict, key, request),
  completeMerge: (key, request) => ipcRenderer.invoke(CHANNELS.completeMerge, key, request),
  abandonMerge: (key, operationId) => ipcRenderer.invoke(CHANNELS.abandonMerge, key, operationId),
  runMergeChecks: (key, request) => ipcRenderer.invoke(CHANNELS.runMergeChecks, key, request),
  cancelMergeChecks: (key, operationId) => ipcRenderer.invoke(CHANNELS.cancelMergeChecks, key, operationId),
  openMergeFolder: (key, operationId) => ipcRenderer.invoke(CHANNELS.openMergeFolder, key, operationId),
  showBranchFolder: key => ipcRenderer.invoke(CHANNELS.showBranchFolder, key),
  commitBranchFiles: (key, request) => ipcRenderer.invoke(CHANNELS.commitBranchFiles, key, request),
  readPush: (key, operationId, remote) => ipcRenderer.invoke(CHANNELS.readPush, key, operationId, remote),
  pushMerge: (key, preview) => ipcRenderer.invoke(CHANNELS.pushMerge, key, preview),
  readFolderSpace: key => ipcRenderer.invoke(CHANNELS.readFolderSpace, key),
  freeFolderSpace: (key, paths) => ipcRenderer.invoke(CHANNELS.freeFolderSpace, key, paths),
  removeTaskFolder: (key, taskId) => ipcRenderer.invoke(CHANNELS.removeTaskFolder, key, taskId),
  checkStart: (key, taskId) => ipcRenderer.invoke(CHANNELS.checkStart, key, taskId),
  startQuest: (key, taskId, platform) => ipcRenderer.invoke(CHANNELS.startQuest, key, taskId, platform),
  openClaude: (key, taskId, isInside) => ipcRenderer.invoke(CHANNELS.openClaude, key, taskId, isInside),
  continueIn: (key, taskId, platform) => ipcRenderer.invoke(CHANNELS.continueIn, key, taskId, platform),
  notYet: (key, taskId) => ipcRenderer.invoke(CHANNELS.notYet, key, taskId),
  finishQuest: (key, taskId, actual, logPath) => ipcRenderer.invoke(CHANNELS.finishQuest, key, taskId, actual, logPath),
  retryTaskLog: (key, taskId, path) => ipcRenderer.invoke(CHANNELS.retryTaskLog, key, taskId, path),
  putBackQuest: (key, taskId, seal) => ipcRenderer.invoke(CHANNELS.putBackQuest, key, taskId, seal),
  putBackNow: (key, taskId) => ipcRenderer.invoke(CHANNELS.putBackNow, key, taskId),
  copyText: text => ipcRenderer.invoke(CHANNELS.copyText, text),
  readHelpers: () => ipcRenderer.invoke(CHANNELS.readHelpers),
  sendHelper: (key, helper, order) => ipcRenderer.invoke(CHANNELS.sendHelper, key, helper, order),
  concileMerge: (key, helper, operationId) => ipcRenderer.invoke(CHANNELS.concileMerge, key, helper, operationId),
  answerHelper: (helper, asked, answer) => ipcRenderer.invoke(CHANNELS.answerHelper, helper, asked, answer),
  stopHelper: helper => ipcRenderer.invoke(CHANNELS.stopHelper, helper),
  onHelpers: listener => {
    const heard = (_: unknown, jobs: Parameters<typeof listener>[0]) => listener(jobs)
    ipcRenderer.on(CHANNELS.helpers, heard)

    return () => ipcRenderer.off(CHANNELS.helpers, heard)
  },
  readShells: () => ipcRenderer.invoke(CHANNELS.readShells),
  readTerminals: () => ipcRenderer.invoke(CHANNELS.readTerminals),
  openTerminal: (key, ask) => ipcRenderer.invoke(CHANNELS.openTerminal, key, ask),
  readTerminal: (id, seq) => ipcRenderer.invoke(CHANNELS.readTerminal, id, seq),
  typeInTerminal: (id, text) => ipcRenderer.invoke(CHANNELS.typeInTerminal, id, text),
  tellSession: (id, text) => ipcRenderer.invoke(CHANNELS.tellSession, id, text),
  pauseSession: id => ipcRenderer.invoke(CHANNELS.pauseSession, id),
  sizeTerminal: (id, columns, rows) => ipcRenderer.invoke(CHANNELS.sizeTerminal, id, columns, rows),
  closeTerminal: (id, isSure) => ipcRenderer.invoke(CHANNELS.closeTerminal, id, isSure),
  readPlace: place => ipcRenderer.invoke(CHANNELS.readPlace, place),
  readFolder: (place, path) => ipcRenderer.invoke(CHANNELS.readFolder, place, path),
  readFile: (place, path) => ipcRenderer.invoke(CHANNELS.readFile, place, path),
  tellUnsaved: (names, isAnswer) => ipcRenderer.invoke(CHANNELS.tellUnsaved, names, isAnswer),
  rewrite: (key, ask) => ipcRenderer.invoke(CHANNELS.rewrite, key, ask),
  stopRewrite: () => ipcRenderer.invoke(CHANNELS.stopRewrite),
  readStamps: (place, paths) => ipcRenderer.invoke(CHANNELS.readStamps, place, paths),
  firstThere: (place, choices) => ipcRenderer.invoke(CHANNELS.firstThere, place, choices),
  saveFile: (place, path, text, stamp) => ipcRenderer.invoke(CHANNELS.saveFile, place, path, text, stamp),
  makeFile: (place, path, kind) => ipcRenderer.invoke(CHANNELS.makeFile, place, path, kind),
  moveFile: (place, from, to) => ipcRenderer.invoke(CHANNELS.moveFile, place, from, to),
  trashFile: (place, path) => ipcRenderer.invoke(CHANNELS.trashFile, place, path),
  showFile: (place, path, how) => ipcRenderer.invoke(CHANNELS.showFile, place, path, how),
  listFiles: place => ipcRenderer.invoke(CHANNELS.listFiles, place),
  runCells: (place, path, runs) => ipcRenderer.invoke(CHANNELS.runCells, place, path, runs),
  interruptKernel: (place, path) => ipcRenderer.invoke(CHANNELS.interruptKernel, place, path),
  stopKernel: (place, path) => ipcRenderer.invoke(CHANNELS.stopKernel, place, path),
  readKernels: () => ipcRenderer.invoke(CHANNELS.readKernels),
  searchFiles: (place, ask) => ipcRenderer.invoke(CHANNELS.searchFiles, place, ask),
  readChanges: place => ipcRenderer.invoke(CHANNELS.readChanges, place),
  readSides: (place, path, from) => ipcRenderer.invoke(CHANNELS.readSides, place, path, from),
  readChat: key => ipcRenderer.invoke(CHANNELS.readChat, key),
  pickBrain: (key, brain) => ipcRenderer.invoke(CHANNELS.pickBrain, key, brain),
  readMinds: () => ipcRenderer.invoke(CHANNELS.readMinds),
  warmChat: key => ipcRenderer.invoke(CHANNELS.warmChat, key),
  sayInChat: (key, text, to, more) => ipcRenderer.invoke(CHANNELS.sayInChat, key, text, to, more),
  takeBack: (key, waiting) => ipcRenderer.invoke(CHANNELS.takeBack, key, waiting),
  stopAnswer: key => ipcRenderer.invoke(CHANNELS.stopAnswer, key),
  doCard: (key, card, on) => ipcRenderer.invoke(CHANNELS.doCard, key, card, on),
  dropCard: (key, card) => ipcRenderer.invoke(CHANNELS.dropCard, key, card),
  readMemories: key => ipcRenderer.invoke(CHANNELS.readMemories, key),
  forgetMemory: (key, helper, id) => ipcRenderer.invoke(CHANNELS.forgetMemory, key, helper, id),
  clearChat: key => ipcRenderer.invoke(CHANNELS.clearChat, key),
  onChat: listener => {
    const tell = (_: unknown, realm: string) => listener(realm)
    ipcRenderer.on(CHANNELS.chat, tell)

    return () => ipcRenderer.removeListener(CHANNELS.chat, tell)
  },
  onAnswering: listener => {
    const tell = (_: unknown, { realm, answering }: { realm: string; answering: Parameters<typeof listener>[1] }) => listener(realm, answering)
    ipcRenderer.on(CHANNELS.answering, tell)

    return () => ipcRenderer.removeListener(CHANNELS.answering, tell)
  },
  onSaveAll: listener => {
    const heard = (_: unknown, isEvery: boolean) => listener(isEvery)
    ipcRenderer.on(CHANNELS.saveAll, heard)

    return () => ipcRenderer.off(CHANNELS.saveAll, heard)
  },
  onKernels: listener => {
    const heard = (_: unknown, kernels: Parameters<typeof listener>[0]) => listener(kernels)
    ipcRenderer.on(CHANNELS.kernels, heard)

    return () => ipcRenderer.off(CHANNELS.kernels, heard)
  },
  onKernelNews: listener => {
    const heard = (_: unknown, news: Parameters<typeof listener>[0]) => listener(news)
    ipcRenderer.on(CHANNELS.kernelNews, heard)

    return () => ipcRenderer.off(CHANNELS.kernelNews, heard)
  },
  onTerminals: listener => {
    const heard = (_: unknown, terminals: Parameters<typeof listener>[0]) => listener(terminals)
    ipcRenderer.on(CHANNELS.terminals, heard)

    return () => ipcRenderer.off(CHANNELS.terminals, heard)
  },
  onTerminalPiece: listener => {
    const heard = (_: unknown, piece: Parameters<typeof listener>[0]) => listener(piece)
    ipcRenderer.on(CHANNELS.terminalPiece, heard)

    return () => ipcRenderer.off(CHANNELS.terminalPiece, heard)
  },
  onTerminalShown: listener => {
    const heard = (_: unknown, terminal: Parameters<typeof listener>[0]) => listener(terminal)
    ipcRenderer.on(CHANNELS.terminalShown, heard)

    return () => ipcRenderer.off(CHANNELS.terminalShown, heard)
  },
  onChange: listener => {
    const heard = () => listener()
    ipcRenderer.on(CHANNELS.changed, heard)

    return () => ipcRenderer.off(CHANNELS.changed, heard)
  },
  onMenu: listener => {
    const heard = (_: unknown, item: Parameters<typeof listener>[0]) => listener(item)
    ipcRenderer.on(CHANNELS.menu, heard)

    return () => ipcRenderer.off(CHANNELS.menu, heard)
  },
  onOpened: listener => {
    const heard = (_: unknown, opened: Parameters<typeof listener>[0]) => listener(opened)
    ipcRenderer.on(CHANNELS.opened, heard)

    return () => ipcRenderer.off(CHANNELS.opened, heard)
  },
  log: (level, text) => ipcRenderer.send(CHANNELS.log, level, text),
}

contextBridge.exposeInMainWorld('engine', engine)
