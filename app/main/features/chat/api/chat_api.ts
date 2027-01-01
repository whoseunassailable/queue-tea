import type { HelperJob, Reply } from '../../../../shared/engine_api'
import { CHAT_CHARS, CHAT_HELPERS, isBrain, isModelName } from '../../../../shared/chat'
import type { Answering, Brain, CardState, ChatAction, ChatCard, ChatHelper, ChatMessage, ChatView, HelperMemories, Looking, NewQuestLine, StartOn, Waiting } from '../../../../shared/chat'
import { dayKey, minutesKept } from '../../../../../hooks/shared/time/domain/services/time'
import { currentTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import { childrenOf } from '../../../../../hooks/shared/backlog/domain/services/families'
import type { Task } from '../../../../../types'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { HelpersApi } from '../../helpers/api/helpers_api'
import type { LocalModels } from '../../models/data/local_models'
import { ModelQuiet } from '../../models/data/local_talk'
import type { Talk, Talked, TalkMessage, Tool } from '../../models/data/local_talk'
import { sessionsRepositoryImpl } from '../../../../../hooks/shared/sessions/data/repositories/sessions_repository_impl'
import { sessionFor } from '../../projects/domain/project_views'
import { readQuestFacts } from '../../tasks/api/detail_api'
import { scopeOf } from '../../tasks/api/scope'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import { CLAUDE_TALK } from '../data/claude_talk'
import type { ClaudeTalk } from '../data/claude_talk'
import { jobMessageId } from '../data/chat_store'
import type { ChatRecord } from '../data/chat_store'
import { canWork, PERSONAS } from '../domain/chat_helpers'
import { asOnePrompt, doGuide, doLines, goOnPrompt, historyOf, systemPrompt, TALK_ROOM, WIDE_ROOM } from '../domain/chat_prompt'
import { CHAT_TEXT as T } from '../domain/chat_text'
import { READING, TOOLS, wishOf } from '../domain/chat_tools'
import type { KnownQuest } from '../domain/chat_tools'
import { helpersNamed, isSmallTalk, isStop, meansCard, onlyAsks, opinionOf, replacedBy, waitingCards, wantsView, yesOrNo } from '../domain/chat_turns'
import { buildsOnIt, claimsCard, claimsDone, withoutThinking } from '../domain/claims'
import { filesNamed } from '../domain/file_names'
import { looksSecret, matching, remembered, without } from '../domain/memory'
import { questNamed } from '../domain/quest_names'
import { linesOf, planFor, questsOf, workedOn } from '../domain/realm_facts'
import { readWords, withoutName } from '../domain/read_words'
import type { Asked } from '../domain/read_words'
import { chatAct } from './chat_act'
import type { ActDeps, Done } from './chat_act'
import { chatLook } from './chat_look'
import type { LookDeps } from './chat_look'

export type ChatDeps = TasksDeps & LookDeps & ActDeps & {
  models: LocalModels
  talk: Talk
  claude: ClaudeTalk
  helpers: Pick<HelpersApi, 'readHelpers' | 'sendHelper' | 'carryOn' | 'tellHelper' | 'answerHelper' | 'stopHelper'>
  changed: (realm: string) => void
  answering: (realm: string, answering: Answering | null) => void
}

export const CHAT_LIMITS = { atOnce: 6, rounds: 12, cards: 3, readChars: 60_000, doneQuests: 12, waiting: 5, helpers: 3, steps: 12 } as const
const DAY = 86_400_000
// Tried first when nobody has picked a model, in this order.
const LIKED = [/^gpt-oss/, /qwen3/i]

type Said = Omit<ChatMessage, 'id' | 'at' | 'from' | 'to'>
// isGuess: the words had the shape of a request, but nothing here is called
// that. A model that is there answers them instead.
type Plain = Said & { isGuess?: true }
// What came with the words: what a start should run on, if the person picked
// that on the card, and what they have open.
// card: the one that waited on the screen when the words were sent.
type More = { on: StartOn; looking: Looking | null; card: string | null }
// What was looked up, for an answer that is asked for a second time.
const FOUND_CHARS = 40_000
type Later = Waiting & { more: More }

export const chatApi = (d: ChatDeps) => {
  const answers = new Map<string, { stop: AbortController; now: Answering }>()
  const later = new Map<string, Later[]>()
  // What was kept of each helper's work, so each change is kept once.
  const keptJobs = new Map<ChatHelper, string>()

  const show = (realm: string, answering: Answering | null) => d.answering(realm, answering)
  const add = async (key: string, ...messages: Omit<ChatMessage, 'id' | 'at'>[]): Promise<void> => {
    await d.store.change(key, from => {
      const old = new Set(messages.flatMap(({ card }) => (card === undefined ? [] : replacedBy(from.messages, card.action))))
      const kept = old.size === 0 ? from.messages : from.messages.map(message => (message.card !== undefined && old.has(message.card.id) ? { ...message, card: { ...message.card, state: 'dropped' as const, outcome: T.replaced } } : message))

      return { ...from, messages: [...kept, ...messages.map(message => ({ ...message, id: d.newChatId(), at: d.now() }))] }
    })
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

  // Its last words came from work that can go on.
  const isResting = (record: ChatRecord, helper: ChatHelper): boolean => canWork(helper) && record.sessions?.[helper] !== undefined && record.messages.findLast(message => message.from === helper)?.job?.canGoOn === true
  const jobsIn = async (key: string): Promise<HelperJob[]> => {
    const read = await d.helpers.readHelpers()

    return read.ok ? read.data.filter(job => job.realm === key && job.status === 'working' && job.merge === null) : []
  }

  const readChat = (key: unknown): Promise<Reply<ChatView>> =>
    reply(d.log, MESSAGES.readChat, async () => {
      const scope = await scopeOf(d, key)
      const [record, brains] = [await d.store.read(scope.key), await brainsNow()]

      return {
        messages: record.messages,
        answering: answers.get(scope.key)?.now ?? null,
        waiting: (later.get(scope.key) ?? []).map(({ id, text, to }) => ({ id, text, to })),
        resting: CHAT_HELPERS.filter(helper => isResting(record, helper)),
        brains,
        brain: brainOf(record, brains),
      }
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
  const aboutNew = (quest: { description: string | null; priority?: NewQuestLine['priority']; criteria?: string[] }): string[] => [
    quest.description ?? '',
    quest.priority === undefined || quest.priority === 'mid' ? '' : T.newPriority(quest.priority),
    quest.criteria === undefined || quest.criteria.length === 0 ? '' : T.doneWhen(quest.criteria),
  ]
  // The card for something a person or a model asked for, in Queue-tea's words.
  const cardFor = (scope: Scope, action: ChatAction, extra: string[] = []): ChatCard => {
    if (action.kind === 'start') return card(action, T.startTitle(action.questIds.length), [...titlesOf(scope, action.questIds), ...extra])
    if (action.kind === 'putBack') return card(action, T.putBackTitle(action.questIds.length), titlesOf(scope, action.questIds), T.putBackLine)
    if (action.kind === 'priority') return card(action, T.priorityTitle(titlesOf(scope, [action.questId])[0] ?? '', action.to), [])
    if (action.kind === 'add') return card(action, T.addTitle, [action.title, ...aboutNew(action)])
    if (action.kind === 'addMany') return card(action, T.addManyTitle(action.quests.length), action.quests.map(quest => [quest.title, ...aboutNew(quest)].filter(part => part !== '').join('\n')))
    if (action.kind === 'tell') return card(action, T.tellTitle(titlesOf(scope, [action.questId])[0] ?? ''), [action.words], T.tellLine)
    if (action.kind === 'remember') return card(action, T.rememberTitle, [action.text])
    if (action.kind === 'edit') {
      const now = scope.record.tasks.find(task => task.id === action.questId)
      const list = (lines: readonly string[]) => (lines.length === 0 ? T.editLine.empty : lines.map(line => `- ${line}`).join('\n'))

      return card(action, T.editTitle(now?.title ?? ''), [
        ...(action.title === undefined ? [] : [T.editLine.title(now?.title ?? '', action.title)]),
        ...(action.description === undefined ? [] : [T.editLine.was(T.editLine.description, now?.description ?? T.editLine.empty), T.editLine.to(T.editLine.description, action.description)]),
        ...(action.criteria === undefined ? [] : [T.editLine.was(T.editLine.criteria, list(now?.criteria ?? [])), T.editLine.to(T.editLine.criteria, list(action.criteria))]),
      ])
    }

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
    const names = (await jobsIn(scope.key)).map(job => PERSONAS[job.helper].name)
    const helping = names.length === 0 ? '' : T.helpersAt(names)
    if (running.length === 0) return { text: `${T.nothingRuns}${helping}` }
    const today = dayKey(d.now(), d.offsetMinutes())
    const sessions = await sessionsRepositoryImpl(d.host, d.home).list()
    const whereOf = (task: Task): string => {
      const session = sessionFor(sessions, task.worktreePath ?? scope.ctx.projectPath, task.id, d.now())
      if (session === null) return T.whereSession[task.codexSince === null ? 'none' : 'codex']

      return T.whereSession[session.cup.mood === 'attention' ? 'needsYou' : session.isTurnRunning ? 'working' : 'open']
    }

    return { text: `${T.running(running.length)}${helping}`, quests: running.map(task => ({ id: task.id, title: task.title, state: 'running', note: T.runningNote(minutesKept(task.minutesByDay[today]), whereOf(task)) })) }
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

  const nameOf = (scope: Scope, id: string): string => titlesOf(scope, [id])[0] ?? id
  const { look, doingOf, firstSight } = chatLook(d, nameOf, (scope, id) => {
    const task = scope.record.tasks.find(one => one.id === id)

    return task === undefined ? null : whyNot(scope, task)
  })
  const act = chatAct(d, { titleOf: nameOf, helperFolder })
  // Who works here now, in a line each, for a mind that is asked about it.
  const workLines = async (key: string): Promise<string[]> =>
    (await jobsIn(key)).map(job => `${PERSONAS[job.helper].name}, on this order: ${job.order.slice(0, 300)}. ${job.steps} steps so far${job.changed.length === 0 ? '' : `, changed ${job.changed.slice(0, 10).join(', ')}`}${job.asks.length === 0 ? '' : '. It waits for an answer from the person'}${job.said === null ? '' : `. Its last words: ${job.said.slice(0, 300)}`}`)
  const lookingLine = (scope: Scope, { questId, path }: Looking): string | null => {
    const quest = questId === null ? undefined : scope.record.tasks.find(task => task.id === questId)
    const parts = [...(path === null ? [] : [`the file ${path}`]), ...(quest === undefined ? [] : [`the quest "${quest.title}"`])]

    return parts.length === 0 ? null : parts.join(' and ')
  }

  type Mind = { ask: (messages: TalkMessage[], tools: Tool[]) => Promise<Talked>; name: string }
  const mindOf = async (scope: Scope, brain: Brain, system: string, signal: AbortSignal, tell: (over: Partial<Answering>) => void): Promise<Mind> => {
    if (brain.kind === 'claude') {
      return {
        name: 'Claude Code',
        ask: async (messages, tools) => {
          const text = await d.claude({
            signal,
            system: tools.length > 0 ? `${system}\n\n${doGuide(tools)}` : system,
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
      ask: async (messages, tools) => {
        // Until its first sign it may be loading, or at work for something else.
        tell({ doing: T.waitingFor(model.name) })
        const said = await d.talk({ model: model.name, tools: model.knowsTools ? tools : [], messages: [{ role: 'system', content: model.knowsTools || tools.length === 0 ? system : `${system}\n\n${doGuide(tools)}` }, ...messages], signal, onHeard: () => tell({ doing: T.thinking }), onText: text => tell({ text, doing: null }) })
        const written = doLines(said.text)

        return { ...said, text: written.text, calls: [...said.calls, ...written.calls] }
      },
    }
  }

  // What it wrote can come out garbled; asked again, it rarely does twice.
  const askTwice = async (mind: Mind, talk: TalkMessage[], signal: AbortSignal, tools: Tool[]): Promise<Talked> => {
    try {
      return await mind.ask(talk, tools)
    } catch (err) {
      if (signal.aborted || !(err instanceof Error) || !/pars(e|ing)|unmarshal|invalid character/i.test(err.message)) throw err
      d.log.warn(`${mind.name} wrote a call that couldn't be read, so it is asked again`)

      return mind.ask(talk, tools)
    }
  }

  const think = async (scope: Scope, helper: ChatHelper, others: ChatHelper[], more: More, brain: Brain, signal: AbortSignal, tell: (over: Partial<Answering>) => void): Promise<{ said: Said[]; next: ChatHelper[] }> => {
    const record = await d.store.read(scope.key)
    const branch = await d.host.run(['git', 'symbolic-ref', '--short', '-q', 'HEAD'], scope.ctx.projectPath)
    const system = systemPrompt({ helper, realm: scope.ctx.projectName, branch: branch.exitCode === 0 ? branch.stdout.trim() : null, day: dayKey(d.now(), d.offsetMinutes()), quests: questLines(scope), memories: (record.memories[helper] ?? []).map(memory => memory.text), ...(await firstSight(scope)), working: await workLines(scope.key), looking: more.looking === null ? null : lookingLine(scope, more.looking), others })
    const mind = await mindOf(scope, brain, system, signal, tell)
    const history = historyOf(record.messages, helper, brain.kind === 'claude' ? WIDE_ROOM : TALK_ROOM)
    const talk = [...history]
    const known = knownOf(scope)
    const cards: ChatCard[] = []
    const files = new Set<string>()
    let open: string | undefined
    let room: number = CHAT_LIMITS.readChars
    let text = ''
    const next: ChatHelper[] = []
    // What it says happened did, if a card was pressed or work was done lately.
    const isLately = record.messages.slice(-6).some(({ card, job }) => job !== undefined || card?.state === 'done' || card?.state === 'partly')
    let wasTold = false
    // What the person's own words leave room for. Work is offered only when
    // something was asked for.
    const asked = withoutName(record.messages.findLast(message => message.from === 'you')?.text ?? '')
    const canOffer = !onlyAsks(asked)
    const tools = isSmallTalk(asked) ? [] : (canOffer ? TOOLS : READING).filter(one => one.function.name !== 'ask_helper' || wantsView(asked))
    const onCard = record.messages.findLast(({ card }) => card?.state === 'waiting')?.card?.action
    const planned = onCard?.kind === 'addMany' ? onCard.quests : onCard?.kind === 'add' ? [{ title: onCard.title, description: onCard.description, priority: onCard.priority ?? 'mid', criteria: onCard.criteria ?? [] }] : []
    let wentWrong = false
    const found: string[] = []
    // The last round is for answering with what was found.
    for (let round = 0; round <= CHAT_LIMITS.rounds; round += 1) {
      const isLast = round === CHAT_LIMITS.rounds
      // Told anew without its calls, or it goes on calling out of habit.
      const said = isLast
        ? await askTwice(mind, [...history, { role: 'user', content: `You looked this up to answer me:\n\n${found.join('\n\n').slice(-FOUND_CHARS)}\n\nAnswer now, in words, with what you found. Say what you did not find.` }], signal, [])
        : await askTwice(mind, talk, signal, tools)
      text = said.text === '' ? text : said.text
      if (said.isCut) text = `${text}\n\n${T.cutOff}`.trim()
      if (said.calls.length === 0 && said.text === '' && cards.length === 0 && !wasTold && !isLast) {
        wasTold = true
        talk.push({ role: 'user', content: 'You wrote nothing. Answer in words.' })
        continue
      }
      if (said.calls.length === 0 && cards.length === 0 && !wasTold && !isLast && (wentWrong || (canOffer && !isLately && claimsDone(said.text)))) {
        wasTold = true
        talk.push({ role: 'assistant', content: said.text }, { role: 'user', content: 'Nothing was done: you called no tool, so no card was shown. If the person asked for it, call the tool now. If not, answer without saying that it happened.' })
        continue
      }
      if (said.calls.length === 0 || said.isCut || isLast) break
      talk.push({ role: 'assistant', content: said.text, ...(said.thinking === '' ? {} : { thinking: said.thinking }), tool_calls: said.calls })
      let hasRead = false
      for (const call of said.calls) {
        const wish = wishOf(call, known, planned)
        let result: string
        if (wish.kind === 'act' && !canOffer) {
          result = 'The person only asked. No card was shown. Answer in words; they can ask for it next.'
          hasRead = true
        } else if (wish.kind === 'wrong') {
          result = `${wish.why} No card was shown.`
          hasRead = true
          wentWrong = true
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
        } else if (wish.kind === 'ask') {
          const isNew = wish.helper !== helper && !others.includes(wish.helper)
          if (isNew && !next.includes(wish.helper)) next.push(wish.helper)
          result = isNew ? 'They answer right after you. Do not answer for them.' : 'They have spoken in this turn already.'
          if (!isNew) hasRead = true
        } else {
          const shown = cardFor(scope, wish.action)
          const isNew = !cards.some(one => JSON.stringify(one.action) === JSON.stringify(shown.action))
          const hasRoom = !isNew || cards.length < CHAT_LIMITS.cards
          if (isNew && hasRoom) cards.push(shown)
          if (!hasRoom) hasRead = true
          result = hasRoom ? 'Shown to the person as a card. It has not happened: they decide.' : `No card was shown: one answer has room for ${CHAT_LIMITS.cards}. Tell the person what is left.`
        }
        talk.push({ role: 'tool', tool_name: call.function.name, content: result })
        if (wish.kind === 'look') found.push(`${call.function.name} ${JSON.stringify(call.function.arguments)}:\n${result}`)
      }
      if (next.length > 0 && cards.length === 0) break
      signal.throwIfAborted()
      // Only cards, with words beside them: there is nothing left to answer.
      if (!hasRead && said.text !== '') break
    }
    const read = [...files].slice(0, 8)
    const [first, ...rest] = cards
    text = withoutThinking(text)
    if (next.length > 0 && text === '') text = T.asks(next.map(one => PERSONAS[one].name))
    // The work itself is for the helper the card would send.
    if (first !== undefined && (claimsCard(text) || (first.action.kind === 'send' && /```(?!mermaid)/.test(text)))) text = T.changes
    else if (first === undefined && wasTold && canOffer && !isLately && claimsDone(text)) text = T.notDone
    else if (first === undefined && onCard !== undefined && buildsOnIt(text)) text = `${text}\n\n${T.stillWaits}`

    const said: Said[] = [
      { text: text !== '' ? text : first !== undefined ? T.changes : open !== undefined ? T.opening(open) : T.empty, by: mind.name, ...(first === undefined ? {} : { card: first }), ...(open === undefined ? {} : { open }), ...(read.length === 0 ? {} : { files: read }) },
      ...rest.map(one => ({ text: '', by: mind.name, card: one })),
    ]

    return { said, next }
  }

  const answerInWords = async (scope: Scope, helper: ChatHelper, others: ChatHelper[], more: More, brain: Brain, stop: AbortController): Promise<ChatHelper[]> => {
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
    let next: ChatHelper[] = []
    try {
      ({ said, next } = await think(scope, helper, others, more, brain, stop.signal, tell))
    } catch (err) {
      const isStopped = stop.signal.aborted
      if (!isStopped && !(err instanceof Refusal)) d.log.error(`${helper} couldn't answer`, err)
      const written = answers.get(scope.key)?.now.text ?? ''
      said = [{ text: isStopped ? `${written}\n\n${T.stopped}`.trim() : err instanceof Refusal ? err.message : brain.kind === 'claude' ? T.claudeGone : err instanceof ModelQuiet ? T.modelQuiet(brain.model) : (await d.models()) === null ? T.ollamaGone : T.noAnswer, ...(isStopped ? {} : { isFailed: true }), by: brain.kind === 'claude' ? 'Claude Code' : brain.model }]
    }
    // Before the message is shown, so the window never shows both.
    show(scope.key, null)
    await add(scope.key, ...said.map(one => ({ ...one, from: helper, to: null })))

    return next
  }
  // Each one that was asked, one after another: the next sees what was said.
  const answerInTurn = async (scope: Scope, asked: ChatHelper[], more: More, brain: Brain, stop: AbortController): Promise<void> => {
    const helpers = [...asked]
    // One may bring in another, so the list can grow while it is gone through.
    for (let i = 0; i < helpers.length; i += 1) {
      const helper = helpers[i] as ChatHelper
      if (i > 0) {
        if (stop.signal.aborted) return
        const now: Answering = { realm: scope.key, from: helper, text: '', doing: T.thinking }
        answers.set(scope.key, { stop, now })
        show(scope.key, now)
      }
      const next = await answerInWords(scope, helper, helpers.slice(0, i), more, brain, stop)
      helpers.push(...next.filter(one => !helpers.includes(one)).slice(0, Math.max(0, CHAT_LIMITS.helpers - helpers.length)))
    }
  }
  // An answer is over: what was said meanwhile has its turn.
  const free = (key: string): void => {
    answers.delete(key)
    const [next, ...rest] = later.get(key) ?? []
    if (next === undefined) return
    later.set(key, rest)
    say(key, next.text, next.to, next.more).then(async answer => {
      // It can't be asked any more; the chat says why, under the words.
      if (!answer.ok) await add(key, { from: 'you', to: next.to, text: next.text }, { from: next.to, to: null, text: answer.error.message, isFailed: true })
    }).catch(err => d.log.error('a message that waited its turn failed', err))
  }

  const moreOf = (value: unknown): More => {
    const { on, looking, card } = (value ?? {}) as { on?: unknown; card?: unknown; looking?: { questId?: unknown; path?: unknown } | null }
    const text = (one: unknown): string | null => (typeof one === 'string' && one !== '' && one.length <= 1_000 && !/[\r\n]/.test(one) ? one : null)

    return { on: startOnOf(on), looking: looking === undefined || looking === null ? null : { questId: text(looking.questId), path: text(looking.path) }, card: text(card) }
  }

  // Words for a helper at work go into its session. They answer its one
  // question, if it asked one, and never give it leave to do something.
  const sayToWorker = async (key: string, job: HelperJob, words: string): Promise<Reply<unknown> | { ok: true; said: string }> => {
    if (isStop(words)) {
      const stopped = await d.helpers.stopHelper(job.helper)

      return stopped.ok ? { ok: true, said: T.stopping(PERSONAS[job.helper].name) } : stopped
    }
    if (yesOrNo(words) !== null && job.asks.some(ask => ask.kind === 'permission')) return { ok: true, said: T.pressThere }
    const [only, ...more] = job.asks
    if (only?.kind === 'question' && more.length === 0 && only.questions.length === 1) return d.helpers.answerHelper(job.helper, only.id, { kind: 'said', answers: [words] })

    return d.helpers.tellHelper(key, job.helper, words)
  }

  const say = (key: unknown, typed: unknown, to?: unknown, given?: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.sayInChat, async () => {
      if (typeof typed !== 'string' || typed.trim() === '') throw new Refusal(MESSAGES.chatEmpty)
      if (typed.length > CHAT_CHARS) throw new Refusal(MESSAGES.chatLong(CHAT_CHARS))
      const more = moreOf(given)
      const text = typed.trim()
      const read = readWords(typed)
      const helper: ChatHelper = read.to ?? opinionOf(typed) ?? (to === undefined || to === null ? 'brewquest' : helperOf(to))
      const asked = [helper, ...helpersNamed(typed).filter(one => one !== helper)].slice(0, CHAT_LIMITS.helpers)
      // The words without the name in front, line breaks kept.
      const words = withoutName(text)
      const scope = await scopeOf(d, key)
      // What it won't remember it doesn't keep in the talk either.
      const keep = () => add(scope.key, { from: 'you', to: helper, text: read.asked?.kind === 'remember' && looksSecret(read.asked.what) ? T.notKept : text })
      const isMemory = read.asked !== null && ['remember', 'forget', 'memories'].includes(read.asked.kind)
      const job = isMemory ? undefined : (await jobsIn(scope.key)).find(one => one.helper === helper)
      const record = await d.store.read(scope.key)
      const agreed = yesOrNo(words)
      // Only a card that was on the screen can be agreed to, and never with words
      // for a helper at work.
      const waiting = job === undefined ? waitingCards(record.messages) : []
      const [only] = waiting.length === 1 ? waiting : []
      const isSeen = only !== undefined && only.id === more.card
      const meant = isSeen && (agreed !== null || meansCard(words, only)) ? only : null
      if (job !== undefined && words !== '') {
        const taken = await sayToWorker(scope.key, job, words)
        if (!taken.ok) throw new Refusal(taken.error.message)
        await keep()
        if ('said' in taken) await add(scope.key, { from: helper, to: null, text: taken.said })

        return null
      }
      let brain = record.brain !== undefined ? record.brain : read.asked !== null ? null : brainOf(record, await brainsNow())
      // After the last await, so two quick sends can't both start an answer.
      if (answers.has(scope.key)) {
        const waiting = later.get(scope.key) ?? []
        if (waiting.length >= CHAT_LIMITS.waiting) throw new Refusal(MESSAGES.chatFull)
        later.set(scope.key, [...waiting, { id: d.newChatId(), text: typed, to: helper, more }])
        d.changed(scope.key)

        return null
      }
      const stop = new AbortController()
      const now: Answering = { realm: scope.key, from: helper, text: '', doing: T.thinking }
      answers.set(scope.key, { stop, now })
      const answerWith = async (said: Said): Promise<null> => {
        await add(scope.key, { ...said, from: helper, to: null })
        free(scope.key)

        return null
      }
      try {
        await keep()
        if (meant !== null) return await answerWith({ text: await settle(scope.key, meant, agreed === 'no' ? null : more.on) })
        // Shown anew under these words, so the next yes is about it.
        if (agreed !== null && only !== undefined) return await answerWith({ text: T.cardIsNew, card: { ...only, id: d.newChatId() } })
        if (agreed !== null && waiting.length > 1) return await answerWith({ text: T.whichCard })
        let guess: string | null = null
        if (read.asked !== null) {
          const { isGuess, ...said }: Plain = await answerPlainly(scope, helper, read.asked, record.brain !== null)
          if (isGuess !== true) return await answerWith(said)
          guess = said.text
          brain ??= brainOf(record, await brainsNow())
        }
        if (words === '') return await answerWith({ text: T.help })
        const session = record.sessions?.[helper]
        if (canWork(helper) && session !== undefined && asked.length === 1 && isResting(record, helper)) {
          const gone = await d.helpers.carryOn(scope.key, helper, { session: session.session, folder: session.folder }, words, goOnPrompt(historyOf(record.messages, helper, WIDE_ROOM), words))
          if (!gone.ok) return await answerWith({ text: gone.error.message, isFailed: true })
          free(scope.key)

          return null
        }
        if (brain === null) {
          if (guess !== null) return await answerWith({ text: guess })
          if (agreed !== null) return await answerWith({ text: T.nothingToAgree })

          return await answerWith(canWork(helper) ? { text: T.changes, card: cardFor(scope, { kind: 'send', helper, order: words }) } : { text: T.pickModel })
        }
      } catch (err) {
        free(scope.key)
        throw err
      }
      show(scope.key, now)
      answerInTurn(scope, asked, more, brain, stop).catch(err => {
        d.log.error(`keeping ${helper}'s answer failed`, err)
        show(scope.key, null)
      }).finally(() => free(scope.key))

      return null
    })

  // Words that still wait their turn, taken back.
  const takeBack = (key: unknown, id: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopAnswer, async () => {
      if (typeof key !== 'string') throw new Refusal(MESSAGES.unknownProject)
      later.set(key, (later.get(key) ?? []).filter(one => one.id !== id))
      d.changed(key)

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

  // The card is taken first, so a second press finds nothing waiting.
  const carryOut = async (key: string, id: string, on: StartOn): Promise<Done> => {
    const from = (await d.store.read(key)).messages.find(message => message.card?.id === id)?.from
    const card = await setCard(key, id, 'waiting', { state: 'doing', outcome: null })
    if (card === null) throw new Refusal(MESSAGES.cardGone)
    let done: Done
    try {
      done = await act(key, card.action, on, from === undefined || from === 'you' ? 'brewquest' : from)
    } catch (err) {
      if (!(err instanceof Refusal)) d.log.error('doing what a card says failed', err)
      done = { state: 'failed', outcome: err instanceof Refusal ? err.message : MESSAGES.doCard }
    }
    await setCard(key, id, 'doing', done)
    if (card.action.kind === 'start' && card.action.thenAsk === true && done.state !== 'failed') {
      const { record } = await scopeOf(d, key)
      const waiting = planFor(record).waiting.filter(({ why }) => why.kind === 'after').map(quest => quest.id)
      await d.store.change(key, kept => ({ ...kept, expecting: [...new Set([...kept.expecting, ...waiting])] }))
    }

    return done
  }
  // A typed yes or no, for the one card that waits. null is a no.
  const settle = async (key: string, card: ChatCard, on: StartOn | null): Promise<string> => {
    if (on !== null) return (await carryOut(key, card.id, on)).outcome
    await setCard(key, card.id, 'waiting', { state: 'dropped', outcome: T.dropped })

    return T.dropped
  }

  const doCard = (key: unknown, id: unknown, on?: unknown): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.doCard, async () => {
      const platform = startOnOf(on)
      const scope = await scopeOf(d, key)
      if (typeof id !== 'string') throw new Refusal(MESSAGES.badValue)
      await carryOut(scope.key, id, platform)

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

  // A helper that was sent to work answers in the realm's chat, once. Its
  // session is kept, so the talk about it can go on, after a restart too.
  const hearHelpers = async (jobs: readonly HelperJob[]): Promise<void> => {
    for (const job of jobs) {
      if (job.merge !== null) continue
      const isWorking = job.status === 'working'
      const mark = `${job.realm} ${job.started} ${job.status} ${job.session}`
      if (keptJobs.get(job.helper) === mark || (isWorking && job.session === null)) continue
      keptJobs.set(job.helper, mark)
      const id = jobMessageId(job.helper, job.started)
      const text = job.status === 'done' ? (job.reply === null || job.reply === '' ? T.empty : job.reply) : job.status === 'stopped' ? T.helperStopped : (job.error ?? T.noAnswer)
      const ended = { order: job.order, steps: job.steps, did: job.did.slice(-CHAT_LIMITS.steps), changed: job.changed, started: job.started, finished: job.finished ?? d.now(), canGoOn: job.session !== null, folder: job.folder }
      try {
        await d.store.change(job.realm, from => {
          if (from.messages.some(message => message.id === id)) return from
          const sessions = job.session === null ? from.sessions : { ...from.sessions, [job.helper]: { session: job.session, folder: job.folder, order: job.order, started: job.started, isWorking } }
          const kept = { ...from, ...(sessions === undefined ? {} : { sessions }) }

          return job.status === 'working' ? kept : { ...kept, messages: [...from.messages, { id, at: d.now(), from: job.helper, to: null, text, by: 'Claude Code', job: { ...ended, status: job.status } }] }
        })
        d.changed(job.realm)
      } catch (err) {
        keptJobs.delete(job.helper)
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

  return { readChat, pickBrain, say, takeBack, stopAnswer, doCard, dropCard, readMemories, forgetMemory, clearChat, lookAgain, hearHelpers, isBusy }
}

const withoutThe = (words: string): string => words.trim().replace(/^the\s+/i, '')

export type ChatApi = ReturnType<typeof chatApi>
