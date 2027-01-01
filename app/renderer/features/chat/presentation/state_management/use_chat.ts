import { useCallback, useEffect, useRef, useState } from 'preact/hooks'

import type { Answering, Brain, ChatHelper, ChatView, Looking, Minds, StartOn } from '../../../../../shared/chat'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import type { Load } from '../../../workspace/state_management/workspace_store'

export type Chat = {
  load: Load<ChatView>
  answering: Answering | null
  retry: () => void
  // The reason it wasn't taken, or null once it was.
  say: (text: string, to: ChatHelper | null, more?: { on?: StartOn; looking?: Looking; card?: string | null; isChoice?: boolean }) => Promise<string | null>
  takeBack: (waiting: string) => Promise<string | null>
  stop: () => Promise<string | null>
  pickBrain: (brain: Brain | null) => Promise<string | null>
  // Who can answer now; null when that couldn't be found out.
  checkMinds: () => Promise<Minds | null>
  // What an answer needs is read while you write. It says nothing when it fails.
  warm: () => void
  doCard: (card: string, on: StartOn) => Promise<string | null>
  dropCard: (card: string) => Promise<string | null>
  clear: () => Promise<string | null>
}

// One realm's chat: read again whenever main says it changed, with the words
// of an answer as they come.
export const useChat = (engine: EngineApi, realm: string): Chat => {
  const [load, setLoad] = useState<Load<ChatView>>({ status: 'loading' })
  const [answering, setAnswering] = useState<Answering | null>(null)
  const number = useRef(0)

  const read = useCallback(async () => {
    number.current += 1
    const mine = number.current
    const answer = await ask(engine, () => engine.readChat(realm))
    if (mine !== number.current) return
    setLoad(was => (answer.ok ? { status: 'ready', data: answer.data } : was.status === 'ready' ? was : { status: 'failed', message: answer.message }))
    if (answer.ok) setAnswering(answer.data.answering)
  }, [engine, realm])

  useEffect(() => {
    setLoad({ status: 'loading' })
    setAnswering(null)
    const stops = [
      engine.onChat(changed => {
        if (changed === realm) void read()
      }),
      engine.onAnswering((changed, now) => {
        if (changed === realm) setAnswering(now)
      }),
    ]
    void read()

    return () => {
      number.current += 1
      stops.forEach(stop => stop())
    }
  }, [engine, realm, read])

  const send = async (work: () => Promise<Reply<unknown>>): Promise<string | null> => {
    const answer = await ask(engine, work)
    // A push says so too; this keeps the page right if one was missed.
    void read()

    return answer.ok ? null : answer.message
  }

  return {
    load,
    answering,
    retry: () => {
      setLoad({ status: 'loading' })
      void read()
    },
    say: (text, to, more) => send(() => (more === undefined ? engine.sayInChat(realm, text, to) : engine.sayInChat(realm, text, to, more))),
    takeBack: waiting => send(() => engine.takeBack(realm, waiting)),
    stop: () => send(() => engine.stopAnswer(realm)),
    pickBrain: brain => send(() => engine.pickBrain(realm, brain)),
    checkMinds: async () => {
      const found = await ask(engine, () => engine.readMinds())

      return found.ok ? found.data : null
    },
    warm: () => void ask(engine, () => engine.warmChat(realm)),
    doCard: (card, on) => send(() => engine.doCard(realm, card, on)),
    dropCard: card => send(() => engine.dropCard(realm, card)),
    clear: () => send(() => engine.clearChat(realm)),
  }
}
