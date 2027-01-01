import type { CardState, ChatAction, ChatHelper, NewQuestLine, StartOn } from '../../../../shared/chat'
import type { Reply } from '../../../../shared/engine_api'
import { inGameWords } from '../../../core/messages'
import type { HelpersApi } from '../../helpers/api/helpers_api'
import { putBackQuest } from '../../tasks/api/back_api'
import { scopeOf } from '../../tasks/api/scope'
import type { Scope, TasksDeps } from '../../tasks/api/scope'
import { startQuest } from '../../tasks/api/start_api'
import { editQuest, fileQuest, setPriority } from '../../tasks/api/tasks_api'
import type { ChatStore } from '../data/chat_store'
import { canWork, PERSONAS } from '../domain/chat_helpers'
import { CHAT_TEXT as T } from '../domain/chat_text'
import { remembered } from '../domain/memory'

export type ActDeps = TasksDeps & {
  store: ChatStore
  newChatId: () => string
  helpers: Pick<HelpersApi, 'sendHelper'>
  tellQuest: (key: string, questId: string, words: string) => Promise<Reply<null>>
}
export type Done = { state: CardState; outcome: string }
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

  const said = async (ran: Promise<Reply<unknown>>, outcome: string): Promise<Done> => {
    const answer = await ran

    return answer.ok ? { state: 'done', outcome } : { state: 'failed', outcome: answer.error.message }
  }

  return async (key: string, action: ChatAction, on: StartOn, from: ChatHelper): Promise<Done> => {
    const scope = await scopeOf(d, key)
    switch (action.kind) {
      case 'start': return start(key, scope, action.questIds, on)
      case 'putBack': return putBack(key, scope, action.questIds)
      case 'priority': return said(setPriority(d, key, action.questId, action.to), T.prioritySet(titleOf(scope, action.questId), action.to))
      case 'add': return add(key, [{ title: action.title, description: action.description, priority: action.priority ?? 'mid', criteria: action.criteria ?? [] }])
      case 'addMany': return add(key, action.quests)
      case 'remember': return remember(key, from, action.text)
      case 'tell': return said(d.tellQuest(key, action.questId, action.words), T.told(titleOf(scope, action.questId)))
      case 'edit': {
        const { questId, title, description, criteria } = action
        const change = { ...(title === undefined ? {} : { title }), ...(description === undefined ? {} : { description }), ...(criteria === undefined ? {} : { criteria }) }

        return said(editQuest(d, key, questId, change), T.edited(title ?? titleOf(scope, questId)))
      }
      case 'send': {
        // The card named a folder. By now another quest may be in hand.
        if (action.folder !== helperFolder(scope)) return { state: 'failed', outcome: T.folderChanged }
        if (!canWork(action.helper)) return { state: 'failed', outcome: T.teacide }

        return said(d.helpers.sendHelper(key, action.helper, action.order), T.sent(PERSONAS[action.helper].name))
      }
    }
  }
}
