import { useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Failed, Loading, Notice } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { CHANGES_LOOK_MS, useLook } from '../../../files/presentation/state_management/use_place'
import { DiffPane } from '../../../files/presentation/widgets/diff_pane'

// What the quest changed since its base branch, committed or not, and one
// file's change at a time. It follows the files with no session open too: you
// may be the one who writes them.
export const RunChanges = ({ engine, place, onOpenFile }: { engine: EngineApi; place: Place; onOpenFile: (path: string) => void }) => {
  const read = useEngineRead(engine, () => engine.readChanges(place), [place.realm, place.questId])
  const [picked, setPicked] = useState<string | null>(null)
  useLook(read.refresh, CHANGES_LOOK_MS)
  if (read.load.status === 'loading') return <Loading line={t.realm.readingChanges} />
  if (read.load.status === 'failed') return <Failed message={read.load.message} onRetry={read.retry} />
  const { files, base, branch } = read.load.data
  // A repository has a branch, or at least a commit.
  if (branch === null && base === null) return <p class="hint">{t.realm.noGit}</p>
  const file = files.find(one => one.path === picked) ?? null

  return (
    <div class="rw-changes">
      {read.note !== null && <Notice line={read.note} onRetry={read.refresh} />}
      <p class="hint">{files.length === 0 ? t.realm.noChanges : t.realm.changesSince(files.length, base)}</p>
      <ul class="rw-files">
        {files.map(one => (
          <li key={one.path}>
            <button type="button" class={one.path === picked ? 'rw-file on' : 'rw-file'} aria-expanded={one.path === picked} title={one.from === null ? one.path : t.realm.movedFrom(one.from)} onClick={() => setPicked(one.path === picked ? null : one.path)}>
              <span class={`rw-kind ${one.kind}`}>{t.realm.kinds[one.kind]}</span>
              <span class="rw-path">{one.path}</span>
              <span class="rw-count">
                {one.added !== null && <span class="plus">+{one.added}</span>} {one.removed !== null && <span class="minus">−{one.removed}</span>}
              </span>
            </button>
            {one === file && one.kind !== 'removed' && (
              <button type="button" class="chip-btn" onClick={() => onOpenFile(one.path)}>
                {t.realm.openFile}
              </button>
            )}
          </li>
        ))}
      </ul>
      {file !== null && <DiffPane key={file.path} engine={engine} place={place} path={file.path} from={file.from} mark={`${file.added}/${file.removed}`} />}
    </div>
  )
}
