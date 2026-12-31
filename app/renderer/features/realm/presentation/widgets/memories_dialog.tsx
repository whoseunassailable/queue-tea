import { useState } from 'preact/hooks'

import type { ChatHelper, HelperMemories } from '../../../../../shared/chat'
import type { EngineApi } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { Failed, Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { CHAT_NAMES } from '../../../chat/domain/chat_people'

// What a helper was asked to remember in this realm, and forgetting it.
export const MemoriesDialog = ({ engine, realm, helper, onClose }: { engine: EngineApi; realm: { key: string; name: string }; helper: ChatHelper; onClose: () => void }) => {
  const read = useEngineRead<HelperMemories>(engine, () => engine.readMemories(realm.key), [realm.key])
  const [problem, setProblem] = useState<string | null>(null)
  const kept = read.load.status === 'ready' ? (read.load.data[helper] ?? []) : []
  const forget = async (id: string) => {
    const answer = await ask(engine, () => engine.forgetMemory(realm.key, helper, id))
    setProblem(answer.ok ? null : answer.message)
    if (answer.ok) read.refresh()
  }

  return (
    <Dialog title={t.realm.memoriesOf(CHAT_NAMES[helper], realm.name)} onCancel={onClose} onSubmit={onClose}>
      {read.load.status === 'loading' && <Loading line={t.realm.readingMemories} />}
      {read.load.status === 'failed' && <Failed message={read.load.message} onRetry={read.retry} />}
      {read.load.status === 'ready' && kept.length === 0 && <p>{t.realm.noMemories(CHAT_NAMES[helper])}</p>}
      {kept.length > 0 && (
        <ul class="rw-memories">
          {kept.map(memory => (
            <li key={memory.id}>
              <span>
                {memory.text} <small>{new Date(memory.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
              </span>
              <button type="button" class="chip-btn" aria-label={t.realm.forgetNamed(memory.text)} onClick={() => void forget(memory.id)}>
                {t.realm.forget}
              </button>
            </li>
          ))}
        </ul>
      )}
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
      <div class="sheet-actions">
        <button type="submit" class="btn primary">
          {t.realm.close}
        </button>
      </div>
    </Dialog>
  )
}
