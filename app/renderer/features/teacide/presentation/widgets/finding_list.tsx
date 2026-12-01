import type { Audit, Finding } from '../../../../../shared/teacide'
import { isConfirmed } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'
import { SeverityBars } from './severity_bars'

type Props = {
  audit: Audit
  findings: readonly Finding[]
  shownId: string | null
  approved: number
  isSending: boolean
  sendProblem: string | null
  onShow: (id: string) => void
  onSend: () => void
}

// The kind of a finding, as sure as its evidence lets it be.
export const sureOf = (finding: Finding): 'sure' | 'guess' | 'view' => (isConfirmed(finding.kind) ? 'sure' : finding.kind === 'hypothesis' ? 'guess' : 'view')

// One audit's findings, most severe first, with the way to BrewQuest at its foot.
export const FindingList = ({ audit, findings, shownId, approved, isSending, sendProblem, onShow, onSend }: Props) => (
  <section class="tc-list panel" aria-labelledby="tc-list-h">
    <header class="tc-list-head">
      <h2 id="tc-list-h">
        {t.teacide.findings} <span class="tc-count">{findings.length}</span>
      </h2>
      <span class="card-note">{t.teacide.sortNote}</span>
    </header>
    <p class="card-note tc-meta">{t.teacide.auditMeta(audit.mode, audit.finished, audit.evidence.length)}</p>
    {audit.held > 0 && <p class="card-note tc-meta">{t.teacide.held(audit.held)}</p>}
    {audit.dropped > 0 && <p class="card-note tc-meta">{t.teacide.dropped(audit.dropped)}</p>}
    <ul class="tc-rows" aria-label={t.teacide.listLabel}>
      {findings.map(f => (
        <li key={f.id}>
          <button type="button" class={`tc-row ${f.status}${f.id === shownId ? ' on' : ''}`} aria-current={f.id === shownId ? 'true' : undefined} onClick={() => onShow(f.id)}>
            <SeverityBars severity={f.severity} word="shown" />
            <span class="tc-row-title">{f.title}</span>
            <span class="tc-row-tags">
              <span class={`tag tc-kind ${sureOf(f)}`}>{t.teacide.kinds[f.kind]}</span>
              {f.status !== 'open' && <span class={`tag tc-status ${f.status}`}>{t.teacide.statuses[f.status]}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
    <footer class="tc-send">
      <p class="tc-send-note">{approved === 0 ? t.teacide.noneApproved : `${t.teacide.readyToSend(approved)} ${t.teacide.sendLine}`}</p>
      {/* The page's loudest button once something is approved; quiet until then. */}
      <button type="button" class={approved === 0 ? 'btn' : 'btn primary'} disabled={approved === 0 || isSending} onClick={onSend}>
        {isSending ? t.teacide.sending : t.teacide.send(approved)}
      </button>
      {sendProblem !== null && (
        <p class="field-error" role="alert">
          {sendProblem}
        </p>
      )}
    </footer>
  </section>
)
