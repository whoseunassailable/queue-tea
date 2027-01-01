import { useState } from 'preact/hooks'

import type { AcademyLearning } from '../../../../../shared/academy'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import type { EngineRead } from '../../../../core/api/use_engine_read'

export type LearningSwitch = 'on' | 'off' | 'pause' | 'resume'
type Changed = { ok: true } | { ok: false; message: string }

export type Learning = {
  load: EngineRead<AcademyLearning>['load']
  isBusy: boolean
  // Null when another change is still on its way, so nothing was asked.
  change: (call: () => Promise<Reply<AcademyLearning>>) => Promise<Changed | null>
  set: (to: LearningSwitch) => Promise<Changed | null>
}

// Learning from finished quests, held by the page: its empty text and the
// panel at its foot read the same state and turn it on the same way.
export const useLearning = (engine: EngineApi, realm: string): Learning => {
  const { load, adopt, refresh } = useEngineRead(engine, () => engine.readAcademyLearning(realm), [realm])
  const [isBusy, setBusy] = useState(false)

  const change: Learning['change'] = async call => {
    if (isBusy) return null
    setBusy(true)
    const answer = await ask(engine, call)
    setBusy(false)
    if (answer.ok) {
      adopt(answer.data)

      return { ok: true }
    }
    refresh()

    return { ok: false, message: answer.message }
  }

  return { load, isBusy, change, set: to => change(() => engine.setAcademyLearning(realm, to)) }
}
