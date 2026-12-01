import type { ComponentChildren } from 'preact'

import type { Audit, AuditProgress } from '../../../../../shared/teacide'
import { TEACIDE_LIMITS } from '../../../../../shared/teacide'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { HelperBot } from '../../../guild/presentation/widgets/helper_bot'

const Stage = ({ mood, title, children }: { mood: string; title: string; children: ComponentChildren }) => (
  <section class="tc-stage panel" aria-labelledby="tc-stage-h">
    <span class={`portrait ${mood}`}>
      <HelperBot id="tea-cide" mood={mood} />
    </span>
    <h2 id="tc-stage-h">{title}</h2>
    {children}
  </section>
)

type Ready = { mode: Audit['mode']; shots: readonly string[]; eyes: readonly string[]; area: string; realm: string }

// Before a run: what pressing Start will do, read back from the setup.
export const ReadyStage = ({ mode, shots, eyes, area, realm }: Ready) => (
  <Stage mood="idle" title={t.teacide.readyTitle(mode)}>
    <ul class="tc-stage-box">
      <li>{t.teacide.readyShots(shots)}</li>
      <li>{t.teacide.readyEyes(eyes)}</li>
      {area.trim() !== '' && <li>{t.teacide.readyArea(area.trim())}</li>}
      <li>{t.teacide.readyReads(realm)}</li>
    </ul>
    <p class="card-note">{t.teacide.readyFoot(TEACIDE_LIMITS.minutes)}</p>
  </Stage>
)

// During a run: what Tea-cide is doing now.
export const RunningStage = ({ shots, progress }: { shots: number; progress: AuditProgress | null }) => (
  <Stage mood="working" title={t.teacide.runningTitle(shots)}>
    <p class="bubble-now" role="status">
      <Spinner />
      <span>{progress?.doing == null ? t.teacide.starting : t.guild.doing(progress.doing.kind, progress.doing.target)}</span>
    </p>
    <p class="card-note">{t.teacide.running(progress?.steps ?? 0, TEACIDE_LIMITS.minutes)}</p>
    <p class="card-note tc-stage-foot">{t.teacide.runningFoot}</p>
  </Stage>
)

// An audit that stopped, failed, or found nothing worth changing.
export const OutcomeStage = ({ audit, isRunning, onRetry }: { audit: Audit; isRunning: boolean; onRetry: () => void }) =>
  audit.outcome === 'done' ? (
    <Stage mood="done" title={t.teacide.nothingFound}>
      <p class="card-note">{t.teacide.auditMeta(audit.mode, audit.finished, audit.evidence.length)}</p>
      {audit.summary !== '' && <blockquote class="tc-summary">{audit.summary}</blockquote>}
      {audit.held > 0 && <p class="card-note">{t.teacide.held(audit.held)}</p>}
      {audit.dropped > 0 && <p class="card-note">{t.teacide.dropped(audit.dropped)}</p>}
      <p class="card-note">{t.teacide.nothingFoundLine}</p>
    </Stage>
  ) : (
    <Stage mood={audit.outcome === 'failed' ? 'failed' : 'stopped'} title={audit.outcome === 'failed' ? t.teacide.failedTitle : t.teacide.stoppedTitle}>
      {audit.error !== null && (
        <p class={audit.outcome === 'failed' ? 'field-error' : 'card-note'} role={audit.outcome === 'failed' ? 'alert' : undefined}>
          {audit.error}
        </p>
      )}
      <p class="card-note">{t.teacide.keptSetup}</p>
      <div>
        <button type="button" class="btn" disabled={isRunning} onClick={onRetry}>
          {t.teacide.retry}
        </button>
      </div>
    </Stage>
  )
