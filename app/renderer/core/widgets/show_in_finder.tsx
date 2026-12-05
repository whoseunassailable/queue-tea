import { useState } from 'preact/hooks'

import type { EngineApi, Reply } from '../../../shared/engine_api'
import { ask } from '../api/engine_client'

type Props = { engine: Pick<EngineApi, 'log'>; label: string; onShow: () => Promise<Reply<null>> }

// Show in Finder after a line that says a file couldn't be read and was left
// as it is, so the file is a press away; and, if the folder can't be shown,
// why not in plain words beside it.
export const ShowInFinder = ({ engine, label, onShow }: Props) => {
  const [failure, setFailure] = useState<string | null>(null)

  return (
    <>
      <button type="button" class="chip-btn" onClick={() => void ask(engine, onShow).then(answer => setFailure(answer.ok ? null : answer.message))}>
        {label}
      </button>
      {failure !== null && (
        <>
          {' '}
          <span class="field-error" role="alert">
            {failure}
          </span>
        </>
      )}
    </>
  )
}
