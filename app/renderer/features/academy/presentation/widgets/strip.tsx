import type { ComponentChildren } from 'preact'

import type { AcademyLive, AcademyView } from '../../../../../shared/academy'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { dayOf, megabytes, spaceLevel } from '../../domain/academy_text'
import type { AcademyFlows } from '../state_management/academy_store'

type Props = {
  view: AcademyView | null
  live: AcademyLive | null
  model: AcademyFlows['model']
  isNarrow: boolean
  isBusy: boolean
  onRollBack: () => void
  onCheckModel: () => void
  onCleanUp: () => void
  onStop: () => void
  onExport: () => void
  onImportResults: () => void
}

const Part = ({ mark, children }: { mark?: string | undefined; children: ComponentChildren }) => (
  <li>
    {mark !== undefined && <span aria-hidden="true">{mark} </span>}
    {children}
  </li>
)

// What a comparison needs, each part a shape and a sentence: the profile in
// use, the model, the evaluator, the space, and a comparison running elsewhere.
export const Strip = ({ view, live, model, isNarrow, isBusy, onRollBack, onCheckModel, onCleanUp, onStop, onExport, onImportResults }: Props) => {
  const { inUse } = view ?? {}
  const level = view === null ? 'free' : spaceLevel(view.space)
  const again = (
    <button type="button" class="chip-btn" onClick={onCheckModel}>
      {t.academy.checkAgain}
    </button>
  )

  return (
    <ul class={isNarrow ? 'ac-strip panel is-narrow' : 'ac-strip panel'} aria-label={t.academy.stripLabel}>
      {inUse !== undefined && (
        <Part mark={inUse.status === 'on-hold' ? '⚠' : '●'}>
          {inUse.status === 'original' ? (isNarrow ? t.academy.originalShort : t.academy.original) : inUse.status === 'active' ? t.academy.active(inUse.lesson, dayOf(inUse.since ?? '')) : t.academy.onHold(inUse.lesson)}{' '}
          {inUse.status !== 'original' && (
            <button type="button" class="chip-btn" disabled={isBusy} onClick={onRollBack}>
              {t.academy.rollBack}
            </button>
          )}
        </Part>
      )}
      {model === 'checking' ? (
        <Part>
          <Spinner /> {t.academy.modelChecking}
        </Part>
      ) : 'failed' in model ? (
        <Part mark="⚠">
          {model.failed} {again}
        </Part>
      ) : model.kind === 'unverified' ? (
        <Part mark="◐">{isNarrow ? t.academy.modelShort : t.academy.modelUnverified(model.name)}</Part>
      ) : (
        <Part mark="○">
          {model.kind === 'none' ? t.academy.modelNone : t.academy.modelOffline} {again}
        </Part>
      )}
      <Part mark="◐">{isNarrow ? t.academy.evaluatorShort : t.academy.evaluator}</Part>
      {view !== null && (
        <Part mark={level === 'free' ? undefined : '⚠'}>
          {level === 'full' ? t.academy.spaceFull : t.academy.space(megabytes(view.space.used), megabytes(view.space.cap), level === 'nearly')}{' '}
          {view.evidence.length + view.lessons.length > 0 && (
            <button type="button" class="chip-btn" disabled={isBusy} onClick={onExport}>
              {t.academy.export}
            </button>
          )}{' '}
          <button type="button" class="chip-btn" disabled={isBusy} onClick={onImportResults}>
            {t.academy.importResults}
          </button>
        </Part>
      )}
      {view !== null && view.damaged > 0 && <Part mark="⚠">{t.academy.damaged(view.damaged)}</Part>}
      {live !== null && live.key !== view?.key && (
        <Part mark="◐">
          {t.academy.busyHere(live.realm)}{' '}
          <button type="button" class="chip-btn" disabled={live.phase === 'stopping'} onClick={onStop}>
            {live.phase === 'stopping' ? t.academy.stopping : t.academy.stop}
          </button>
        </Part>
      )}
      {live === null && view?.busy?.kind === 'elsewhere' && <Part mark="◐">{t.academy.busyElsewhere}</Part>}
      {live === null && view?.busy?.kind === 'interrupted' && (
        <Part mark="⚠">
          {t.academy.interrupted}{' '}
          <button type="button" class="chip-btn" disabled={isBusy} onClick={onCleanUp}>
            {t.academy.cleanUp}
          </button>
        </Part>
      )}
    </ul>
  )
}
