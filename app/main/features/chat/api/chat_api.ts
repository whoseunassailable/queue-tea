import type { HelperJob, Reply } from '../../../../shared/engine_api'
import { CHAT_CHARS, CHAT_HELPERS, isBrain, isModelName } from '../../../../shared/chat'
import type { Answering, Brain, CardState, ChatAction, ChatCard, ChatHelper, ChatMessage, ChatView, HelperMemories, StartOn } from '../../../../shared/chat'
import { FILE_LIMITS } from '../../../../shared/files'
import { dayKey } from '../../../../../hooks/shared/time/domain/services/time'
import { currentTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import { childrenOf } from '../../../../../hooks/shared/backlog/domain/services/families'
import type { Task } from '../../../../../types'
import { inGameWords, MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { FilesApi } from '../../files/api/files_api'
import type { HelpersApi } from '../../helpers/api/helpers_api'
import type { LocalModels } from '../../models/data/local_models'
import { ModelQuiet } from '../../models/data/local_talk'
import type { Talk, TalkMessage, ToolCall } from '../../models/data/local_talk'
import { putBackQuest } from '../../tasks/api/back_api'
import { readQuestFacts } from '../../tasks/api/detail_api'
import { scopeOf } from '../../tasks/api/scope'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import { startQuest } from '../../tasks/api/start_api'
import { fileQuest, setPriority } from '../../tasks/api/tasks_api'
import { CLAUDE_TALK } from '../data/claude_talk'
import type { ClaudeTalk } from '../data/claude_talk'
import type { ChatRecord, ChatStore } from '../data/chat_store'
import { canWork, PERSONAS } from '../domain/chat_helpers'
import { asOnePrompt, doGuide, doLines, historyOf, systemPrompt } from '../domain/chat_prompt'
import { CHAT_TEXT as T } from '../domain/chat_text'
import { TOOLS, wishOf } from '../domain/chat_tools'
import type { KnownQuest, Look } from '../domain/chat_tools'
import { filesNamed, holdsSecrets } from '../domain/file_names'
import { looksSecret, matching, remembered, without } from '../domain/memory'
import { questNamed } from '../domain/quest_names'
import { linesOf, planFor, questsOf, workedOn } from '../domain/realm_facts'
import { readWords } from '../domain/read_words'
import type { Asked } from '../domain/read_words'

export type ChatDeps = TasksDeps & {
  store: ChatStore
  newChatId: () => string
  models: LocalModels
  talk: Talk
  claude: ClaudeTalk
  helpers: Pick<HelpersApi, 'sendHelper'>
  files: Pick<FilesApi, 'readFile' | 'realOf' | 'searchFiles' | 'readChanges' | 'listFiles'>
  changed: (realm: string) => void
  answering: (realm: string, answering: Answering | null) => void
}

export const CHAT_LIMITS = { atOnce: 6, rounds: 8, cards: 3, readChars: 60_000, fileChars: 24_000, hits: 60, doneQuests: 12 } as const
const DAY = 86_400_000
// Tried first when nobody has picked a model, in this order.
const LIKED = [/^gpt-oss/, /qwen3/i]

type Said = Omit<ChatMessage, 'id' | 'at' | 'from' | 'to'>
// isGuess: the words had the shape of a request, but nothing here is called
// that. A model that is there answers them instead.
type Plain = Said & { isGuess?: true }
type Done = { state: CardState; outcome: string }

export const chatApi = (d: ChatDeps) => {
  const answers = new Map<string, { stop: AbortController; now: Answering }>()
  const seenJobs = new Set<string>()

  const show = (realm: string, answering: Answering | null) => d.answering(realm, answering)
  const add = async (key: string, ...messages: Omit<ChatMessage, 'id' | 'at'>[]): Promise<void> => {
    await d.store.change(key, from => ({ ...from, messages: [...from.messages, ...messages.map(message => ({ ...message, id: d.newChatId(), at: d.now() }))] }))
    d.changed(key)
  }
  const helperOf = (value: unknown): ChatHelper => {
    if (!(CHAT_HELPERS as readonly unknown[]).includes(value)) throw new Refusal(MESSAGES.badValue)

    return value as ChatHelper
  }

  const brainsNow = async (): Promise<Brain[]> => [...((await d.models()) ?? []).map(({ name }) => ({ kind: 'local' as const, model: name })), { kind: 'claude' as const }]
  // What was picked, or a model on this computer when nothing was: words only
  // leave for Claude when Rohan picked Claude.
  const brainOf = (record: ChatRecord, brains: readonly Brain[]): Brain | null => {
    if (record.brain !== undefined) return record.brain
    const local = brains.filter(brain => brain.kind === 'local')

    return LIKED.map(like => local.find(brain => like.test(brain.model))).find(brain => brain !== undefined) ?? local[0] ?? null
  }

  const readChat = (key: unknown): Promise<Reply<ChatView>> =>
    reply(d.log, MESSAGES.readChat, async () => {
      const scope = await scopeOf(d, key)
      const [record, brains] = [await d.store.read(scope.key), await brainsNow()]

      return { messages: record.messages, answering: answers.get(scope.key)?.now ?? null, brains, brain: brainOf(record, brains) }
    })

  const pickBrain = (key: unknown, brain: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.pickBrain, async () => {
      if (brain !== null && !isBrain(brain)) throw new Refusal(MESSAGES.badValue)
      const scope = await scopeOf(d, key)
      await d.store.change(scope.key, from => ({ ...from, brain: brain === null ? null : brain.kind === 'claude' ? { kind: 'claude' } : { kind: 'local', model: brain.model } }))
      d.changed(scope.key)

      return null
    })

  // ---- answers that need no model

  const card = (action: ChatAction, title: string, lines: string[], note?: string): ChatCard => ({ id: d.newChatId(), action, title, lines: lines.filter(line => line !== ''), ...(note === undefined ? {} : { note }), state: 'waiting', outcome: null })
  const titlesOf = ({ record }: Scope, ids: readonly string[]): string[] => ids.map(id => record.tasks.find(task => task.id === id)?.title ?? id)
  // Where a helper that is sent now would work.
  const helperFolder = (scope: Scope): string => currentTask(scope.record.tasks)?.worktreePath ?? scope.ctx.projectPath
  // The card for something a person or a model asked for, in Queue-tea's words.
  const cardFor = (scope: Scope, action: ChatAction, extra: string[] = []): ChatCard => {
    if (action.kind === 'start') return card(action, T.startTitle(action.questIds.length), [...titlesOf(scope, action.questIds), ...extra])
    if (action.kind === 'putBack') return card(action, T.putBackTitle(action.questIds.length), titlesOf(scope, action.questIds), T.putBackLine)
    if (action.kind === 'priority') return card(action, T.priorityTitle(titlesOf(scope, [action.questId])[0] ?? '', action.to), [])
    if (action.kind === 'add') return card(action, T.addTitle, [action.title, action.description ?? ''])

    const folder = helperFolder(scope)

    return card({ ...action, folder }, T.sendTitle(PERSONAS[action.helper].name), [action.order], T.sendLine(folder))
  }

  const pick = (words: string, quests: readonly Task[]): Task | Plain => {
    const found = questNamed(words, quests)
    const match = found.kind === 'none' ? questNamed(withoutThe(words), quests) : found
    if (match.kind === 'one') return match.quest

    return match.kind === 'none' ? { text: T.none(words), isGuess: true } : { text: T.many(words, match.quests.map(quest => quest.title)) }
  }
  const isTask = (one: Task | Plain): one is Task => 'state' in one

  const statusOf = async (scope: Scope): Promise<Said> => {
    const running = questsOf(scope.record).filter(task => task.state === 'current')
    if (running.length === 0) return { text: T.nothingRuns }
    const today = dayKey(d.now(), d.offsetMinutes())

    return { text: T.running(running.length), quests: running.map(task => ({ id: task.id, title: task.title, state: 'running', note: T.runningNote(task.minutesByDay[today] ?? 0, task.codexSince === null ? null : T.whereSession.codex) })) }
  }

  const readyOf = (scope: Scope): Said => {
    const plan = planFor(scope.record)
    if (plan.ready.length + plan.waiting.length === 0) return { text: T.nothingWaits }

    return { text: plan.ready.length === 0 ? T.noneReady : T.ready(plan.ready.length, plan.waiting.length), quests: linesOf(plan) }
  }

  const startAll = (scope: Scope): Said => {
    const plan = planFor(scope.record)
    if (plan.ready.length === 0) return readyOf(scope)
    const later = plan.waiting.filter(({ why }) => why.kind === 'after').length
    const first = plan.ready.slice(0, CHAT_LIMITS.atOnce)

    return { ...readyOf(scope), text: `${T.ready(plan.ready.length, plan.waiting.length)}${first.length < plan.ready.length ? T.firstOnes(first.length) : ''}${T.startLine(later)}`, card: cardFor(scope, { kind: 'start', questIds: first.map(quest => quest.id), ...(later > 0 ? { thenAsk: true } : {}) }) }
  }

  const whyNot = (scope: Scope, task: Task): string | null => {
    const line = linesOf(planFor(scope.record)).find(quest => quest.id === task.id)

    return line?.note ?? null
  }

  const whyOf = async (scope: Scope, task: Task): Promise<Said> => {
    if (task.state === 'done') return { text: T.isDone(task.title) }
    if (childrenOf(task, scope.record.tasks).length > 0) return { text: T.isSaga(task.title) }
    if (task.state === 'queued') {
      const why = whyNot(scope, task)

      return { text: why === null ? T.isReady(task.title) : T.waits(task.title, why) }
    }
    const facts = await readQuestFacts(d, scope.key, task.id)
    const checks = facts.ok ? (facts.data.recipe?.checks ?? []) : []
    const last = checks.at(-1)
    const blocker = task.checkpoint?.blockers[0]

    return { text: `${last !== undefined && !last.isOk ? T.checkFailed(task.title, last.command, last.summary) : T.runningWell(task.title)}${blocker === undefined ? '' : T.blocker(blocker)}` }
  }

  const openOf = async (scope: Scope, words: string): Promise<Plain> => {
    const listed = await d.files.listFiles({ realm: scope.key, questId: null })
    if (!listed.ok) return { text: listed.error.message }
    const found = filesNamed(words, listed.data.paths)
    if (found.length === 0) return { text: T.noFile(words), isGuess: true }

    return found.length === 1 && found[0] !== undefined ? { text: T.opening(found[0]), open: found[0], files: found } : { text: T.whichFile(words), files: found.slice(0, 8) }
  }

  const memoryAnswer = async (key: string, helper: ChatHelper, asked: Extract<Asked, { kind: 'remember' | 'forget' | 'memories' }>): Promise<Said> => {
    const mine = (await d.store.read(key)).memories[helper] ?? []
    if (asked.kind === 'memories') return { text: mine.length === 0 ? T.noMemories : T.memories(mine.map(memory => memory.text)) }
    if (asked.kind === 'remember') {
      const kept = remembered(mine, asked.what, d.newChatId(), d.now())
      if (!kept.ok) return { text: T.memory[kept.why] }
      await d.store.change(key, from => ({ ...from, memories: { ...from.memories, [helper]: kept.memories } }))

      return { text: T.remembered }
    }
    const found = matching(mine, asked.what)
    if (found.length === 0) return { text: T.forgetNone(asked.what) }
    // Words that fit several forget none of them, unless one says exactly that.
    const exact = found.filter(memory => memory.text.toLowerCase() === asked.what.toLowerCase())
    const gone = exact.length > 0 ? exact : found
    if (gone.length > 1) return { text: T.forgetMany(gone.map(memory => memory.text)) }
    await d.store.change(key, from => ({ ...from, memories: { ...from.memories, [helper]: without(from.memories[helper] ?? [], gone.map(memory => memory.id)) } }))

    return { text: T.forgot(gone.map(memory => memory.text)) }
  }

  const answerPlainly = async (scope: Scope, helper: ChatHelper, asked: Asked, hasBrain: boolean): Promise<Plain> => {
    const { tasks } = scope.record
    const open = tasks.filter(one => one.state === 'queued' || one.state === 'current')
    switch (asked.kind) {
      case 'help': return { text: hasBrain ? T.help : `${T.help} ${T.helpNoModel}` }
      case 'status': return statusOf(scope)
      case 'ready': return readyOf(scope)
      case 'remember': case 'forget': case 'memories': return memoryAnswer(scope.key, helper, asked)
      case 'open': return openOf(scope, asked.what)
      case 'add': return { text: T.changes, card: cardFor(scope, { kind: 'add', title: asked.title, description: null }) }
      case 'worked': {
        const back = asked.when === 'today' ? [0] : asked.when === 'yesterday' ? [1] : [0, 1, 2, 3, 4, 5, 6]
        const rows = workedOn(scope.record, back.map(n => dayKey(d.now() - n * DAY, d.offsetMinutes())))

        return rows.length === 0
          ? { text: T.workedNothing(asked.when) }
          : { text: T.worked(asked.when, rows.length, rows.reduce((sum, row) => sum + row.minutes, 0)), quests: rows.map(row => ({ id: row.id, title: row.title, state: row.isDone ? 'done' : 'running', note: T.workedNote(row.minutes) })) }
      }
      case 'start': {
        if (asked.what === 'all') return startAll(scope)
        const task = pick(asked.what, open)
        if (!isTask(task)) return task
        if (task.state === 'current') return { text: T.isRunning(task.title) }
        if (childrenOf(task, tasks).length > 0) return { text: T.isSaga(task.title) }
        const why = whyNot(scope, task)

        return why === null ? { text: T.changes, card: cardFor(scope, { kind: 'start', questIds: [task.id] }) } : { text: T.waits(task.title, why) }
      }
      case 'putBack': {
        const task = pick(asked.what, open)
        if (!isTask(task)) return task

        return task.state === 'current' ? { text: T.changes, card: cardFor(scope, { kind: 'putBack', questIds: [task.id] }) } : { text: T.notRunning(task.title) }
      }
      case 'putBackAll': {
        const running = tasks.filter(one => one.state === 'current' && (asked.priority === null || one.priority === asked.priority))

        return running.length === 0 ? { text: T.noneToPutBack(asked.priority) } : { text: T.changes, card: cardFor(scope, { kind: 'putBack', questIds: running.map(one => one.id) }) }
      }
      case 'why': {
        const task = pick(asked.what, tasks.filter(one => one.state !== 'removed'))

        if (!isTask(task)) return task
        const said = await whyOf(scope, task)

        // “The build” may be a quest's name or just the build.
        return withoutThe(asked.what).toLowerCase() === withoutThe(task.title).toLowerCase() ? said : { ...said, isGuess: true }
      }
      case 'priority': {
        const task = pick(asked.what, open)
        if (!isTask(task)) return task

        return task.priority === asked.to ? { text: T.alreadyPriority(task.title, asked.to) } : { text: T.changes, card: cardFor(scope, { kind: 'priority', questId: task.id, to: asked.to }) }
      }
    }
  }

  // ---- answers a model writes

  const knownOf = ({ record }: Scope): KnownQuest[] => questsOf(record).flatMap(({ id, title, state }) => (state === 'removed' ? [] : [{ id, title, state }]))
  const questLines = (scope: Scope): string[] => {
    const plan = new Map(linesOf(planFor(scope.record)).map(line => [line.id, line]))
    const quests = questsOf(scope.record)
    const line = (task: Task, state: string) => `- ${task.title} (${state}, ${task.priority} priority)`
    const done = quests.filter(task => task.state === 'done').sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''))

    return [
      ...quests.filter(task => task.state === 'current').map(task => line(task, 'running')),
      ...quests.filter(task => task.state === 'queued').map(task => line(task, typeof plan.get(task.id)?.note === 'string' ? `waits: ${plan.get(task.id)?.note}` : 'can start')),
      ...done.slice(0, CHAT_LIMITS.doneQuests).map(task => line(task, 'finished')),
    ]
  }

  // What a model reads: the project's own files, through the same calls the
  // editor uses, so nothing outside the folder.
  const look = async (scope: Scope, want: Look): Promise<string> => {
    const place = { realm: scope.key, questId: null }
    if (want.kind === 'file') {
      // By where it leads: a link or a short name can stand for such a file.
      if ([want.path, await d.files.realOf(place, want.path) ?? ''].some(holdsSecrets)) return 'This file can hold passwords or keys, so Queue-tea does not read it.'
      const read = await d.files.readFile(place, want.path)
      if (!read.ok) return read.error.message
      if (read.data.kind !== 'text') return 'This is not a text file.'
      const { text } = read.data

      return text.length > CHAT_LIMITS.fileChars ? `${text.slice(0, CHAT_LIMITS.fileChars)}\n(The file goes on: ${text.length} characters in all.)` : text
    }
    if (want.kind === 'search') {
      const found = await d.files.searchFiles(place, { text: want.text.slice(0, FILE_LIMITS.searchChars), isRegex: false, isCaseSensitive: false, isWholeWord: false })
      if (!found.ok) return found.error.message
      const hits = found.data.hits.filter(hit => !holdsSecrets(hit.path)).slice(0, CHAT_LIMITS.hits)

      return hits.length === 0 ? 'Nothing found.' : hits.map(hit => `${hit.path}:${hit.line}: ${hit.text.trim().slice(0, 200)}`).join('\n')
    }
    const task = scope.record.tasks.find(one => one.id === want.questId)
    if (task === undefined) return 'That quest is gone.'
    if (want.kind === 'changes') {
      const changes = await d.files.readChanges({ realm: scope.key, questId: task.id })
      if (!changes.ok) return changes.error.message

      return changes.data.files.length === 0 ? 'Nothing has changed yet.' : changes.data.files.map(file => `${file.kind} ${file.path}${file.added === null ? '' : ` +${file.added} -${file.removed}`}`).join('\n')
    }
    const facts = await readQuestFacts(d, scope.key, task.id)
    const recipe = facts.ok ? facts.data.recipe : null

    return JSON.stringify({
      title: task.title, state: task.state, priority: task.priority, description: task.description, criteria: task.criteria, branch: task.branch,
      waits: whyNot(scope, task), checks: recipe?.checks ?? [], next: task.checkpoint?.nextAction ?? null, blockers: task.checkpoint?.blockers ?? [], helpers: task.helpers.on,
    })
  }

  const doingOf = (scope: Scope, want: Look): string => (want.kind === 'file' ? T.readingFile(want.path) : want.kind === 'search' ? T.searching(want.text) : T.lookingAt(titlesOf(scope, [want.questId])[0] ?? ''))

  type Mind = { ask: (messages: TalkMessage[]) => Promise<{ text: string; thinking: string; calls: ToolCall[]; isCut: boolean }>; name: string }
  const mindOf = async (scope: Scope, brain: Brain, system: string, signal: AbortSignal, tell: (over: Partial<Answering>) => void): Promise<Mind> => {
    if (brain.kind === 'claude') {
      return {
        name: 'Claude Code',
        ask: async messages => {
          const text = await d.claude({
            signal,
            system: `${system}\n\n${doGuide(TOOLS)}`,
            prompt: asOnePrompt(messages, CLAUDE_TALK.promptChars),
            onDoing: () => tell({ doing: T.thinking }),
          })

          return { ...doLines(text), thinking: '', isCut: false }
        },
      }
    }
    const model = ((await d.models()) ?? []).find(one => one.name === brain.model)
    if (model === undefined) throw new Refusal(T.ollamaGone)

    return {
      name: model.name,
      ask: async messages => {
        // Until its first sign it may be loading, or at work for something else.
        tell({ doing: T.waitingFor(model.name) })
        const said = await d.talk({ model: model.name, tools: model.knowsTools ? TOOLS : [], messages: [{ role: 'system', content: model.knowsTools ? system : `${system}\n\n${doGuide(TOOLS)}` }, ...messages], signal, onHeard: () => tell({ doing: T.thinking }), onText: text => tell({ text, doing: null }) })
        const written = doLines(said.text)

        return { ...said, text: written.text, calls: [...said.calls, ...written.calls] }
      },
    }
  }

  const think = async (scope: Scope, helper: ChatHelper, brain: Brain, signal: AbortSignal, tell: (over: Partial<Answering>) => void): Promise<Said[]> => {
    const record = await d.store.read(scope.key)
    const branch = await d.host.run(['git', 'symbolic-ref', '--short', '-q', 'HEAD'], scope.ctx.projectPath)
    const system = systemPrompt({ helper, realm: scope.ctx.projectName, branch: branch.exitCode === 0 ? branch.stdout.trim() : null, day: dayKey(d.now(), d.offsetMinutes()), quests: questLines(scope), memories: (record.memories[helper] ?? []).map(memory => memory.text) })
    const mind = await mindOf(scope, brain, system, signal, tell)
    const talk = historyOf(record.messages, helper)
    const known = knownOf(scope)
    const cards: ChatCard[] = []
    const files = new Set<string>()
    let open: string | undefined
    let room: number = CHAT_LIMITS.readChars
    let text = ''
    for (let round = 0; round < CHAT_LIMITS.rounds; round += 1) {
      const said = await mind.ask(talk)
      text = said.text === '' ? text : said.text
      if (said.isCut) text = `${text}\n\n${T.cutOff}`.trim()
      if (said.calls.length === 0 || said.isCut) break
      talk.push({ role: 'assistant', content: said.text, ...(said.thinking === '' ? {} : { thinking: said.thinking }), tool_calls: said.calls })
      let hasRead = false
      for (const call of said.calls) {
        const wish = wishOf(call, known)
        let result: string
        if (wish.kind === 'wrong') {
          result = `${wish.why} No card was shown.`
          hasRead = true
        } else if (wish.kind === 'look') {
          tell({ doing: doingOf(scope, wish.look), text: '' })
          result = room <= 0 ? T.roomFull : (await look(scope, wish.look)).slice(0, room)
          room -= result.length
          if (wish.look.kind === 'file') files.add(wish.look.path)
          hasRead = true
        } else if (wish.kind === 'open') {
          const listed = await d.files.listFiles({ realm: scope.key, questId: null })
          const [found] = listed.ok ? filesNamed(wish.path, listed.data.paths) : []
          open = found ?? open
          if (found === undefined) hasRead = true
          else files.add(found)
          result = found === undefined ? T.noFile(wish.path) : `${found} is open in the editor now.`
        } else {
          const next = cardFor(scope, wish.action)
          const isNew = !cards.some(one => JSON.stringify(one.action) === JSON.stringify(next.action))
          const hasRoom = !isNew || cards.length < CHAT_LIMITS.cards
          if (isNew && hasRoom) cards.push(next)
          if (!hasRoom) hasRead = true
          result = hasRoom ? 'Shown to the person as a card. It has not happened: they decide.' : `No card was shown: one answer has room for ${CHAT_LIMITS.cards}. Tell the person what is left.`
        }
        talk.push({ role: 'tool', tool_name: call.function.name, content: result })
      }
      signal.throwIfAborted()
      // Only cards, with words beside them: there is nothing left to answer.
      if (!hasRead && said.text !== '') break
    }
    const read = [...files].slice(0, 8)
    const [first, ...more] = cards

    return [
      { text: text !== '' ? text : first !== undefined ? T.changes : open !== undefined ? T.opening(open) : T.empty, by: mind.name, ...(first === undefined ? {} : { card: first }), ...(open === undefined ? {} : { open }), ...(read.length === 0 ? {} : { files: read }) },
      ...more.map(one => ({ text: '', by: mind.name, card: one })),
    ]
  }

  const answerInWords = async (scope: Scope, helper: ChatHelper, brain: Brain, stop: AbortController): Promise<void> => {
    let last = 0
    const tell = (over: Partial<Answering>) => {
      const mine = answers.get(scope.key)
      if (mine?.stop !== stop) return
      const isNewDoing = 'doing' in over && over.doing !== mine.now.doing
      mine.now = { ...mine.now, ...over }
      // Words come many times a second; the window needs a few.
      if (isNewDoing || d.now() - last > 80) {
        last = d.now()
        show(scope.key, mine.now)
      }
    }
    let said: Said[]
    try {
      said = await think(scope, helper, brain, stop.signal, tell)
    } catch (err) {
      const isStopped = stop.signal.aborted
      if (!isStopped && !(err instanceof Refusal)) d.log.error(`${helper} couldn't answer`, err)
      const written = answers.get(scope.key)?.now.text ?? ''
      said = [{ text: isStopped ? `${written}\n\n${T.stopped}`.trim() : err instanceof Refusal ? err.message : brain.kind === 'claude' ? T.claudeGone : err instanceof ModelQuiet ? T.modelQuiet(brain.model) : (await d.models()) === null ? T.ollamaGone : T.noAnswer, ...(isStopped ? {} : { isFailed: true }) }]
    }
    // Before the message is shown, so the window never shows both.
    answers.delete(scope.key)
    show(scope.key, null)
    await add(scope.key, ...said.map(one => ({ ...one, from: helper, to: null })))
  }

  const say = (key: unknown, typed: unknown, to?: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.sayInChat, async () => {
      if (typeof typed !== 'string' || typed.trim() === '') throw new Refusal(MESSAGES.chatEmpty)
      if (typed.length > CHAT_CHARS) throw new Refusal(MESSAGES.chatLong(CHAT_CHARS))
      const read = readWords(typed)
      const helper: ChatHelper = read.to ?? (to === undefined || to === null ? 'brewquest' : helperOf(to))
      const scope = await scopeOf(d, key)
      const record = await d.store.read(scope.key)
      let brain = record.brain !== undefined ? record.brain : read.asked !== null ? null : brainOf(record, await brainsNow())
      // After the last await, so two quick sends can't both start an answer.
      if (answers.has(scope.key)) throw new Refusal(MESSAGES.chatBusy)
      const stop = new AbortController()
      const now: Answering = { realm: scope.key, from: helper, text: '', doing: T.thinking }
      answers.set(scope.key, { stop, now })
      try {
        // What it won't remember it doesn't keep in the talk either.
        await add(scope.key, { from: 'you', to: read.to, text: read.asked?.kind === 'remember' && looksSecret(read.asked.what) ? T.notKept : typed.trim() })
        if (read.asked !== null || brain === null || read.words === '') {
          const { isGuess, ...said }: Plain = read.asked !== null ? await answerPlainly(scope, helper, read.asked, record.brain !== null) : { text: brain === null ? T.pickModel : T.help }
          if (isGuess === true) brain ??= brainOf(record, await brainsNow())
          if (isGuess !== true || brain === null) {
            answers.delete(scope.key)
            await add(scope.key, { ...said, from: helper, to: null })

            return null
          }
        }
      } catch (err) {
        answers.delete(scope.key)
        throw err
      }
      show(scope.key, now)
      answerInWords(scope, helper, brain, stop).catch(err => {
        d.log.error(`keeping ${helper}'s answer failed`, err)
        answers.delete(scope.key)
        show(scope.key, null)
      })

      return null
    })

  const stopAnswer = (key: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopAnswer, async () => {
      if (typeof key !== 'string') throw new Refusal(MESSAGES.unknownProject)
      answers.get(key)?.stop.abort()

      return null
    })

  // ---- cards

  const startOnOf = (value: unknown): StartOn => {
    if (value === undefined || value === null || value === 'claude') return 'claude'
    if (value === 'codex') return 'codex'
    const { local } = value as { local?: unknown }
    if (typeof local !== 'string' || !isModelName(local)) throw new Refusal(MESSAGES.badPlatform)

    return { local }
  }

  const act = async (key: string, action: ChatAction, on: StartOn): Promise<Done> => {
    const scope = await scopeOf(d, key)
    const nameOf = (id: string) => titlesOf(scope, [id])[0] ?? id
    if (action.kind === 'start') {
      const started: string[] = []
      const unseen: string[] = []
      const problems: string[] = []
      // One after another: each makes its own folder with git.
      for (const id of action.questIds) {
        const ran = await startQuest(d, key, id, on)
        if (!ran.ok) problems.push(T.notStarted(nameOf(id), ran.error.message))
        else if (ran.data.kind === 'held') problems.push(T.notStarted(nameOf(id), inGameWords(ran.data.hold.reason)))
        else {
          started.push(nameOf(id))
          if (ran.data.handover.kind === 'failed' || ran.data.handover.kind === 'notFound') unseen.push(nameOf(id))
        }
      }
      const where = typeof on === 'string' ? T.startedIn[on] : T.startedIn.local

      return { state: problems.length === 0 ? 'done' : started.length === 0 ? 'failed' : 'partly', outcome: [...(started.length === 0 ? [] : [T.started(started, where)]), ...(unseen.length === 0 ? [] : [T.noTerminal(unseen)]), ...problems].join(' ') }
    }
    if (action.kind === 'putBack') {
      const [back, asked, problems]: [string[], string[], string[]] = [[], [], []]
      for (const id of action.questIds) {
        const ran = await putBackQuest(d, key, id, null)
        if (!ran.ok) problems.push(T.notBack(nameOf(id), ran.error.message))
        else (ran.data.went === 'back' ? back : asked).push(nameOf(id))
      }

      return { state: problems.length === 0 ? 'done' : back.length + asked.length === 0 ? 'failed' : 'partly', outcome: [...(back.length === 0 ? [] : [T.putBack(back)]), ...(asked.length === 0 ? [] : [T.askedBack(asked)]), ...problems].join(' ') }
    }
    // The card named a folder. By now another quest may be in hand.
    if (action.kind === 'send' && action.folder !== helperFolder(scope)) return { state: 'failed', outcome: T.folderChanged }
    const [ran, outcome] =
      action.kind === 'priority'
        ? [await setPriority(d, key, action.questId, action.to), T.prioritySet(nameOf(action.questId), action.to)]
        : action.kind === 'add'
          ? [await fileQuest(d, key, { title: action.title, priority: 'mid', difficulty: 'medium', parent: { kind: 'none' }, description: action.description, criteria: [], criteriaByParent: null }), T.added(action.title)]
          : [canWork(action.helper) ? await d.helpers.sendHelper(key, action.helper, action.order) : { ok: false as const, error: { message: T.teacide } }, T.sent(PERSONAS[action.helper].name)]

    return ran.ok ? { state: 'done', outcome } : { state: 'failed', outcome: ran.error.message }
  }

  const setCard = async (key: string, id: string, from: CardState, over: { state: CardState; outcome: string | null }): Promise<ChatCard | null> => {
    let found: ChatCard | null = null
    await d.store.change(key, record => {
      const card = record.messages.find(message => message.card?.id === id)?.card
      if (card === undefined || card.state !== from) return record
      found = { ...card, ...over }

      return { ...record, messages: record.messages.map(message => (message.card?.id === id && found !== null ? { ...message, card: found } : message)) }
    })
    d.changed(key)

    return found
  }

  // Do it. The card is taken first, so a second press finds nothing waiting.
  const doCard = (key: unknown, id: unknown, on?: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.doCard, async () => {
      const platform = startOnOf(on)
      const scope = await scopeOf(d, key)
      if (typeof id !== 'string') throw new Refusal(MESSAGES.badValue)
      const card = await setCard(scope.key, id, 'waiting', { state: 'doing', outcome: null })
      if (card === null) throw new Refusal(MESSAGES.cardGone)
      let done: Done
      try {
        done = await act(scope.key, card.action, platform)
      } catch (err) {
        if (!(err instanceof Refusal)) d.log.error('doing what a card says failed', err)
        done = { state: 'failed', outcome: err instanceof Refusal ? err.message : MESSAGES.doCard }
      }
      await setCard(scope.key, id, 'doing', done)
      if (card.action.kind === 'start' && card.action.thenAsk === true && done.state !== 'failed') {
        const { record } = await scopeOf(d, scope.key)
        const waiting = planFor(record).waiting.filter(({ why }) => why.kind === 'after').map(quest => quest.id)
        await d.store.change(scope.key, from => ({ ...from, expecting: [...new Set([...from.expecting, ...waiting])] }))
      }

      return null
    })

  const dropCard = (key: unknown, id: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.doCard, async () => {
      const scope = await scopeOf(d, key)
      if (typeof id !== 'string') throw new Refusal(MESSAGES.badValue)
      await setCard(scope.key, id, 'waiting', { state: 'dropped', outcome: T.dropped })

      return null
    })

  // ---- what the chat hears from the rest of the app

  // A quest that waited can start now: it is brought up again, never started.
  let isLooking = false
  const lookAgain = async (keys: readonly string[]): Promise<void> => {
    if (isLooking) return
    isLooking = true
    const lookIn = async (key: string): Promise<void> => {
      const kept = await d.store.read(key)
      if (kept.expecting.length === 0) return
      const scope = await scopeOf(d, key)
      const plan = planFor(scope.record)
      const queued = new Set(scope.record.tasks.filter(task => task.state === 'queued').map(task => task.id))
      const now = plan.ready.filter(quest => kept.expecting.includes(quest.id)).slice(0, CHAT_LIMITS.atOnce)
      const left = kept.expecting.filter(id => queued.has(id) && !now.some(quest => quest.id === id))
      if (left.length === kept.expecting.length) return
      await d.store.change(key, from => ({ ...from, expecting: left }))
      if (now.length > 0) await add(key, { from: 'brewquest', to: null, text: T.canStartNow(now.map(quest => quest.title)), card: cardFor(scope, { kind: 'start', questIds: now.map(quest => quest.id) }) })
    }
    try {
      // One realm that can't be read doesn't keep the others waiting.
      for (const key of keys) await lookIn(key).catch(err => d.log.error(`looking for quests that can start now failed in ${key}`, err))
    } finally {
      isLooking = false
    }
  }

  // A helper that was sent to work answers in the realm's chat, once.
  const hearHelpers = async (jobs: readonly HelperJob[]): Promise<void> => {
    for (const job of jobs) {
      const id = `job-${job.helper}-${job.started}`
      if (job.status === 'working' || job.merge !== null || seenJobs.has(id)) continue
      seenJobs.add(id)
      const text = job.status === 'done' ? (job.reply ?? T.empty) : job.status === 'stopped' ? T.helperStopped : (job.error ?? T.noAnswer)
      try {
        await d.store.change(job.realm, from => (from.messages.some(message => message.id === id) ? from : { ...from, messages: [...from.messages, { id, at: d.now(), from: job.helper, to: null, text, by: 'Claude Code' }] }))
        d.changed(job.realm)
      } catch (err) {
        d.log.error(`keeping ${job.helper}'s answer failed`, err)
      }
    }
  }

  // ---- memories

  const readMemories = (key: unknown): Promise<Reply<HelperMemories>> => reply(d.log, MESSAGES.readMemories, async () => (await d.store.read((await scopeOf(d, key)).key)).memories)

  const forgetMemory = (key: unknown, helper: unknown, id: unknown): Promise<Reply<HelperMemories>> =>
    reply(d.log, MESSAGES.forgetMemory, async () => {
      const [scope, who] = [await scopeOf(d, key), helperOf(helper)]
      if (typeof id !== 'string') throw new Refusal(MESSAGES.badValue)
      const kept = await d.store.change(scope.key, from => ({ ...from, memories: { ...from.memories, [who]: without(from.memories[who] ?? [], [id]) } }))
      d.changed(scope.key)

      return kept.memories
    })

  const clearChat = (key: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.clearChat, async () => {
      const scope = await scopeOf(d, key)
      if (answers.has(scope.key)) throw new Refusal(MESSAGES.chatBusy)
      await d.store.change(scope.key, from => ({ ...from, messages: from.messages.filter(message => message.card?.state === 'doing') }))
      d.changed(scope.key)

      return null
    })

  const isBusy = (): boolean => answers.size > 0

  return { readChat, pickBrain, say, stopAnswer, doCard, dropCard, readMemories, forgetMemory, clearChat, lookAgain, hearHelpers, isBusy }
}

const withoutThe = (words: string): string => words.trim().replace(/^the\s+/i, '')

export type ChatApi = ReturnType<typeof chatApi>
