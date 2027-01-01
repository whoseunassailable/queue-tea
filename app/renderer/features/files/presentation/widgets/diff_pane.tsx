import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Failed, Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { typeOf } from '../../domain/file_kind'
import { editorModule } from '../state_management/editor_module'
import { CHANGES_LOOK_MS, useLook } from '../state_management/use_place'
import '../files.css'

// Two texts side by side, or one under the other where it is narrow.
export const DiffBox = ({ path, before, after }: { path: string; before: string; after: string }) => {
  const box = useRef<HTMLDivElement>(null)
  const [tries, setTries] = useState(0)
  const [isFailed, setFailed] = useState(false)
  useEffect(() => {
    let isHere = true
    let diff: { dispose: () => void } | null = null
    editorModule().then(({ makeDiff }) => {
      if (isHere && box.current !== null) diff = makeDiff(box.current, { before, after, language: typeOf(path).language })
    }).catch(() => isHere && setFailed(true))

    return () => {
      isHere = false
      diff?.dispose()
    }
  }, [before, after, path, tries])
  if (isFailed) return <Failed message={t.code.editorFailed} onRetry={() => { setFailed(false); setTries(tries + 1) }} />

  return <div class="fl-diff" ref={box} role="group" aria-label={t.code.changeOf(path)} />
}

// One changed file, before and after. mark changes with how many lines did, so
// it is read again at once; the same number of other lines is seen a little later.
export const DiffPane = ({ engine, place, path, from, mark }: { engine: EngineApi; place: Place; path: string; from: string | null; mark: string }) => {
  const read = useEngineRead(engine, () => engine.readSides(place, path, from), [place.realm, place.questId, path, from, mark])
  useLook(read.refresh, CHANGES_LOOK_MS)
  if (read.load.status === 'loading') return <Loading line={t.code.readingChange} />
  if (read.load.status === 'failed') return <Failed message={read.load.message} onRetry={read.retry} />
  const { before, after, isBinary } = read.load.data
  if (isBinary || (before === null && after === null)) return <p class="hint">{isBinary ? t.code.binaryChange : t.code.goneChange}</p>

  return <DiffBox path={path} before={before ?? ''} after={after ?? ''} />
}
