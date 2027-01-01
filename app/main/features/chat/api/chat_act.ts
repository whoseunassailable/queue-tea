import type { CardState, ChatAction, ChatHelper, NewQuestLine, NoteLine, StartOn } from '../../../../shared/chat'
import type { Reply } from '../../../../shared/engine_api'
import { isoLocal } from '../../../../../hooks/shared/time/domain/services/time'
import { inGameWords, MESSAGES } from '../../../core/messages'
import { Refusal } from '../../../core/reply'
import type { HelpersApi } from '../../helpers/api/helpers_api'
import { putBackQuest } from '../../tasks/api/back_api'
import { edit, scopeOf } from '../../tasks/api/scope'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import { startQuest } from '../../tasks/api/start_api'
import { editQuest, fileQuest, setPriority } from '../../tasks/api/tasks_api'
import type { ChatStore } from '../data/chat_store'
import { canWork, PERSONAS } from '../domain/chat_helpers'
import { CHAT_TEXT as T } from '../domain/chat_text'
import { remembered } from '../domain/memory'
import { filedPlan, joinedNote, waitingFor } from '../domain/plan_filing'
import type { FindDeps } from './chat_find'

export type ActDeps = TasksDeps & Pick<FindDeps, 'notes' | 'calendar'> & {
  store: ChatStore
  newChatId: () => string
  helpers: Pick<HelpersApi, 'sendHelper'>
  tellQuest: (key: string, questId: string, words: string) => Promise<Reply<null>>
}
// notes: the ones it wrote, to open.
export type Done = { state: CardState; outcome: string; notes?: NoteLine[] }
type Places = { titleOf: (scope: Scope, id: string) => string; helperFolder: (scope: Scope) => string }

const stateOf = (did: number, problems: number): CardState => (problems === 0 ? 'done' : did === 0 ? 'failed' : 'partly')

// What a card says, done after the person agreed to it. from is the helper
// whose card it is.
export const chatAct = (d: ActDeps, { titleOf, helperFolder }: Places) => {
  const start = async (key: string, scope: Scope, questIds: string[], on: StartOn): Promise<Done> => {
    const started: string[] = []
    const unseen: string[] = []
    const problems: string[] = []
    // One after another: each makes its own folder with git.
    for (const id of questIds) {
      const ran = await startQuest(d, key, id, on)
      if (!ran.ok) problems.push(T.notStarted(titleOf(scope, id), ran.error.message))
      else if (ran.data.kind === 'held') problems.push(T.notStarted(titleOf(scope, id), inGameWords(ran.data.hold.reason)))
      else {
        started.push(titleOf(scope, id))
        if (ran.data.handover.kind === 'failed' || ran.data.handover.kind === 'notFound') unseen.push(titleOf(scope, id))
      }
    }
    const where = typeof on === 'string' ? T.startedIn[on] : T.startedIn.local

    return { state: stateOf(started.length, problems.length), outcome: [...(started.length === 0 ? [] : [T.started(started, where)]), ...(unseen.length === 0 ? [] : [T.noTerminal(unseen)]), ...problems].join(' ') }
  }

  const putBack = async (key: string, scope: Scope, questIds: string[]): Promise<Done> => {
    const [back, asked, problems]: [string[], string[], string[]] = [[], [], []]
    for (const id of questIds) {
      const ran = await putBackQuest(d, key, id, null)
      if (!ran.ok) problems.push(T.notBack(titleOf(scope, id), ran.error.message))
      else (ran.data.went === 'back' ? back : asked).push(titleOf(scope, id))
    }

    return { state: stateOf(back.length + asked.length, problems.length), outcome: [...(back.length === 0 ? [] : [T.putBack(back)]), ...(asked.length === 0 ? [] : [T.askedBack(asked)]), ...problems].join(' ') }
  }

  const add = async (key: string, quests: NewQuestLine[]): Promise<Done> => {
    const added: string[] = []
    const problems: string[] = []
    for (const quest of quests) {
      const ran = await fileQuest(d, key, { ...quest, difficulty: 'medium', parent: { kind: 'none' }, criteriaByParent: null })
      if (ran.ok) added.push(quest.title)
      else problems.push(T.notAdded(quest.title, ran.error.message))
    }

    return { state: stateOf(added.length, problems.length), outcome: [...(added.length === 0 ? [] : [T.added(added)]), ...problems].join(' ') }
  }

  const remember = async (key: string, from: ChatHelper, text: string): Promise<Done> => {
    const kept = remembered((await d.store.read(key)).memories[from] ?? [], text, d.newChatId(), d.now())
    if (!kept.ok) return { state: 'failed', outcome: T.memory[kept.why] }
    await d.store.change(key, record => ({ ...record, memories: { ...record.memories, [from]: kept.memories } }))

    return { state: 'done', outcome: T.remembered }
  }

  // The whole plan in one change of the record: all of it, or none.
  const plan = async (key: string, action: Extract<ChatAction, { kind: 'plan' }>): Promise<Done> => {
    let title = action.title
    const ran = await edit(d, key, MESSAGES.fileQuest, async ({ deps, ctx }) => {
      const now = isoLocal(await deps.env.now(), ctx.offsetMinutes)
      let why: string | null = null
      const saved = await deps.records.update(record => {
        const filed = filedPlan(record.tasks, action, { now, newId: deps.env.newId })
        if (filed.kind === 'refused') {
          why = filed.why === '' ? T.planGone : inGameWords(filed.why)

          return record
        }
        title = filed.saga

        return { ...record, tasks: filed.tasks }
      })
      if (why !== null) throw new Refusal(why)

      return saved
    })

    return ran.ok ? { state: 'done', outcome: T.planned(title, action.steps.length) } : { state: 'failed', outcome: ran.error.message }
  }

  // One thing after another, so what was done before a refusal stands and is said.
  const change = async (key: string, scope: Scope, action: Extract<ChatAction, { kind: 'edit' }>): Promise<Done> => {
    const { questId, title, description, criteria, due, priority, waitsFor } = action
    const name = title ?? titleOf(scope, questId)
    const words = { ...(title === undefined ? {} : { title }), ...(description === undefined ? {} : { description }), ...(criteria === undefined ? {} : { criteria }), ...(due === undefined ? {} : { due }) }
    const all: (() => Promise<Reply<unknown>>)[] = [
      ...(Object.keys(words).length === 0 ? [] : [() => editQuest(d, key, questId, words)]),
      ...(priority === undefined ? [] : [() => setPriority(d, key, questId, priority)]),
      ...(waitsFor === undefined ? [] : [() => edit(d, key, MESSAGES.editQuest, async ({ deps }) => {
        let isRefused = false
        const saved = await deps.records.update(record => {
          const tasks = waitingFor(record.tasks, questId, waitsFor)
          isRefused = tasks === null

          return tasks === null ? record : { ...record, tasks }
        })
        if (isRefused) throw new Refusal(T.cantWait(name))

        return saved
      })]),
    ]
    let did = 0
    for (const one of all) {
      const ran = await one()
      if (!ran.ok) return { state: stateOf(did, 1), outcome: [...(did === 0 ? [] : [T.edited(name)]), ran.error.message].join(' ') }
      did += 1
    }

    return { state: 'done', outcome: T.edited(name) }
  }

  const write = async (key: string, { title, body, folder }: Extract<ChatAction, { kind: 'note' }>): Promise<Done> => {
    const made = await d.notes.createNote(key, { title, body, folder, type: null })
    if (!made.ok) return { state: 'failed', outcome: made.error.message }
    // A title that was taken meanwhile got a number.
    const name = made.data.view.notes.find(note => note.id === made.data.id)?.title ?? title

    return { state: 'done', outcome: T.noted(name), notes: [{ id: made.data.id, title: name }] }
  }
  // Onto the note as it is now, and only if nobody wrote in it meanwhile.
  const append = async (key: string, { noteId, text }: Extract<ChatAction, { kind: 'noteAdd' }>): Promise<Done> => {
    const read = await d.notes.readNotes(key)
    if (!read.ok) return { state: 'failed', outcome: read.error.message }
    const note = read.data.notes.find(one => one.id === noteId)
    if (note === undefined) return { state: 'failed', outcome: T.noteChanged }
    const { title, folder, type, isPinned, tags, meeting, body, stamp } = note
    const saved = await d.notes.saveNote(key, noteId, { title, folder, type, isPinned, tags, meeting, body: joinedNote(body, text) }, stamp)
    if (!saved.ok) return { state: 'failed', outcome: saved.error.message }

    return saved.data.kind === 'saved' ? { state: 'done', outcome: T.notedMore(title), notes: [{ id: noteId, title }] } : { state: 'failed', outcome: T.noteChanged }
  }

  const said = async (ran: Promise<Reply<unknown>>, outcome: string): Promise<Done> => {
    const answer = await ran

    return answer.ok ? { state: 'done', outcome } : { state: 'failed', outcome: answer.error.message }
  }

  return async (key: string, action: ChatAction, on: StartOn, from: ChatHelper): Promise<Done> => {
    const scope = await scopeOf(d, key)
    // It may have been finished or removed since the card was shown.
    if ((action.kind === 'priority' || action.kind === 'edit') && !scope.record.tasks.some(task => task.id === action.questId && (task.state === 'queued' || task.state === 'current'))) return { state: 'failed', outcome: T.questGone }
    switch (action.kind) {
      case 'start': return start(key, scope, action.questIds, on)
      case 'putBack': return putBack(key, scope, action.questIds)
      case 'priority': return said(setPriority(d, key, action.questId, action.to), T.prioritySet(titleOf(scope, action.questId), action.to))
      case 'add': return add(key, [{ title: action.title, description: action.description, priority: action.priority ?? 'mid', criteria: action.criteria ?? [] }])
      case 'addMany': return add(key, action.quests)
      case 'remember': return remember(key, from, action.text)
      case 'tell': return said(d.tellQuest(key, action.questId, action.words), T.told(titleOf(scope, action.questId)))
      case 'edit': return change(key, scope, action)
      case 'plan': return plan(key, action)
      case 'note': return write(key, action)
      case 'noteAdd': return append(key, action)
      case 'event': return said(d.calendar.saveCalendarEvent(key, null, action.event), T.scheduled(action.event.title))
      case 'send': {
        // The card named a folder. By now another quest may be in hand.
        if (action.folder !== helperFolder(scope)) return { state: 'failed', outcome: T.folderChanged }
        if (!canWork(action.helper)) return { state: 'failed', outcome: T.teacide }

        return said(d.helpers.sendHelper(key, action.helper, action.order), T.sent(PERSONAS[action.helper].name))
      }
    }
  }
}
