import type { Audit } from '../../../../../shared/teacide'
import { TEACIDE_LIMITS } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'
import { statusCountsOf } from '../../domain/teacide_form'

// The realm's past audits, newest first, each with where its findings stand.
export const AuditHistory = ({ audits, shownId, onShow }: { audits: readonly Audit[]; shownId: string | null; onShow: (id: string) => void }) => (
  <nav class="tc-history" aria-label={t.teacide.history}>
    {audits.length === 0 ? (
      <p class="card-note">{t.teacide.noAudits}</p>
    ) : (
      <ul>
        {audits.map(a => {
          const label = t.teacide.auditOf(a.mode, a.finished)
          const counts = statusCountsOf(a.findings)

          return (
            <li key={a.id}>
              <button type="button" class={a.id === shownId ? 'tc-past on' : 'tc-past'} aria-current={a.id === shownId ? 'true' : undefined} aria-label={t.teacide.showAudit(label)} onClick={() => onShow(a.id)}>
                <span class="tc-past-top">
                  <b>{t.teacide.when(a.finished)}</b>
                  <span class="card-note">{t.teacide.modes[a.mode]}</span>
                </span>
                <span class="card-note">{t.teacide.historyShots(a.area, a.evidence.length)}</span>
                <span class="tc-past-tags">
                  {a.outcome === 'stopped' && <span class="tag tc-status rejected">{t.teacide.historyStopped}</span>}
                  {a.outcome === 'failed' && <span class="tag tc-status rejected">{t.teacide.historyFailed}</span>}
                  {a.outcome === 'done' && counts.length === 0 && <span class="tag tc-status rejected">{t.teacide.historyNone}</span>}
                  {counts.map(({ status, count }) => (
                    <span key={status} class={`tag tc-status ${status}`}>
                      {t.teacide.historyCount(count, status)}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    )}
    <p class="card-note tc-foot">{t.teacide.historyFoot(TEACIDE_LIMITS.audits)}</p>
  </nav>
)
