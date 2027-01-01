import type { Reply } from '../../../../shared/engine_api'
import { CLOUD_BRAINS } from '../../../../shared/chat'
import type { Brain, CloudBrain } from '../../../../shared/chat'
import type { Rewrite, RewriteAsk } from '../../../../shared/files'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import type { LocalModels } from '../../models/data/local_models'
import { ModelQuiet } from '../../models/data/local_talk'
import type { Talk } from '../../models/data/local_talk'
import { scopeOf } from '../../tasks/api/scope'
import type { TasksDeps } from '../../tasks/api/scope'
import { CloudProblem, cloudSays } from '../data/cloud_talk'
import type { CloudTalk } from '../data/cloud_talk'
import { CHAT_TEXT as T } from '../domain/chat_text'
import { holdsSecrets } from '../../files/domain/secret_files'
import { linesIn, REWRITE, REWRITE_SYSTEM, rewritePrompt } from '../domain/rewrite'

type Deps = TasksDeps & {
  // Who answers in the realm's chat answers here too.
  brainFor: (realm: string) => Promise<Brain | null>
  models: LocalModels
  talk: Talk
  cloud: Record<CloudBrain, CloudTalk>
}

const askOf = (value: unknown): RewriteAsk => {
  const { path, before, picked, after, wish } = (value ?? {}) as Record<keyof RewriteAsk, unknown>
  if (typeof path !== 'string' || typeof before !== 'string' || typeof picked !== 'string' || typeof after !== 'string' || typeof wish !== 'string') throw new Refusal(MESSAGES.badValue)
  if (wish.trim() === '') throw new Refusal(MESSAGES.chatEmpty)
  if (wish.length > REWRITE.wishChars) throw new Refusal(MESSAGES.chatLong(REWRITE.wishChars))
  if (picked.length > REWRITE.pickedChars) throw new Refusal(MESSAGES.rewriteLong)
  if (holdsSecrets(path)) throw new Refusal(MESSAGES.rewriteSecret)

  return { path, before, picked, after, wish }
}

// Changes picked lines by words. It answers with the new lines and writes
// nothing: the editor shows the difference, and the person takes it or not.
export const rewriteApi = (d: Deps) => {
  let running: AbortController | null = null

  const rewrite = (realm: unknown, value: unknown): Promise<Reply<Rewrite>> =>
    reply(d.log, MESSAGES.rewrite, async () => {
      const ask = askOf(value)
      const scope = await scopeOf(d, realm)
      if (running !== null) throw new Refusal(MESSAGES.rewriteBusy)
      const mine = new AbortController()
      running = mine
      try {
        const brain = await d.brainFor(scope.key)
        if (brain === null) throw new Refusal(MESSAGES.rewriteNobody)
        if (brain.kind !== 'local') {
          const text = await d.cloud[brain.kind]({ system: REWRITE_SYSTEM, prompt: rewritePrompt(ask), signal: mine.signal, onText: () => {}, onHeard: () => {} }).catch((err: unknown) => {
            if (!mine.signal.aborted && err instanceof CloudProblem) {
              d.log.warn(`${brain.kind} gave no answer: ${err.why}`)
              throw new Refusal(cloudSays(brain.kind, err))
            }
            throw err
          })

          return found(text, ask.picked, CLOUD_BRAINS[brain.kind])
        }
        if (!((await d.models()) ?? []).some(model => model.name === brain.model)) throw new Refusal(T.ollamaGone)
        const said = await d.talk({ model: brain.model, tools: [], messages: [{ role: 'system', content: REWRITE_SYSTEM }, { role: 'user', content: rewritePrompt(ask) }], signal: mine.signal, onText: () => {}, onHeard: () => {} })
        if (said.isCut) throw new Refusal(MESSAGES.rewriteCut)

        return found(said.text, ask.picked, brain.model)
      } catch (err) {
        if (mine.signal.aborted) throw new Refusal(MESSAGES.rewriteStopped)
        if (err instanceof ModelQuiet) throw new Refusal(MESSAGES.rewriteQuiet)
        throw err
      } finally {
        running = null
      }
    })
  const found = (text: string, picked: string, by: string): Rewrite => {
    const lines = linesIn(text, picked)
    if (lines === null) throw new Refusal(MESSAGES.rewriteNone)

    return { text: lines, by }
  }

  const stopRewrite = (): Promise<Reply<null>> =>
    reply(d.log, MESSAGES.stopAnswer, async () => {
      running?.abort()

      return null
    })

  return { rewrite, stopRewrite, isBusy: () => running !== null }
}
