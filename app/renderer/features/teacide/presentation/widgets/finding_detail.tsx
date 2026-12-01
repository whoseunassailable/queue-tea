import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'

import { noteFileUrl } from '../../../../../shared/note_attachments'
import type { Audit, Evidence, Finding, FindingDecision } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'
import { choicesOf, shotsOf } from '../../domain/teacide_form'
import { sureOf } from './finding_list'
import { SeverityBars } from './severity_bars'

const Part = ({ title, children }: { title: string; children: ComponentChildren }) => (
  <div class="tc-part">
    <h4>{title}</h4>
    <p>{children}</p>
  </div>
)

const List = ({ title, items }: { title: string; items: readonly string[] }) =>
  items.length === 0 ? null : (
    <div class="tc-part">
      <h4>{title}</h4>
      <ul>
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )

type Props = {
  realm: string
  audit: Audit
  finding: Finding
  position: string
  isBusy: boolean
  problem: string | null
  onDecide: (decision: FindingDecision) => void
  onZoom: (shot: Evidence) => void
  onBack: () => void
}

// One finding, three parts first: what's wrong, why it matters, what should
// change. The rest is a press away, and the decision is Rohan's.
export const FindingDetail = ({ realm, audit, finding: f, position, isBusy, problem, onDecide, onZoom, onBack }: Props) => {
  const [isOpen, setOpen] = useState(false)
  const shots = shotsOf(f, audit)
  const choices = choicesOf(f)
  const main = choices.filter(choice => choice !== 'investigate')

  return (
    <section class="tc-detail panel" aria-labelledby="tc-detail-h">
      <div class="tc-detail-top">
        <button type="button" class="chip-btn tc-back" onClick={onBack}>
          ‹ {t.teacide.allFindings}
        </button>
        <span class="card-note">{position}</span>
      </div>
      <div class="tc-detail-body">
        {f.status !== 'open' && (
          <p class={`tc-banner ${f.status}`} role="status">
            {f.status === 'sent' ? (f.note === null ? t.teacide.statuses.sent : t.teacide.sentTo(f.note.title)) : t.teacide.banners[f.status]}
          </p>
        )}
        <p class="tc-id">{f.id}</p>
        <p class="tc-chips">
          <span class={`tag tc-kind ${sureOf(f)}`}>{t.teacide.kinds[f.kind]}</span>
          <span class={`tag tc-sev ${f.severity}`}>
            <SeverityBars severity={f.severity} /> {t.teacide.severities[f.severity]}
          </span>
        </p>
        <h2 id="tc-detail-h">{f.title}</h2>
        <p class="card-note">{t.teacide.placeLine(f.place, shots.map(one => one.label), f.confidence)}</p>
        {f.kind === 'hypothesis' && <p class="tc-unverified">{t.teacide.unverified}</p>}
        <Part title={t.teacide.wrong}>{f.wrong}</Part>
        <Part title={t.teacide.matters}>{f.matters}</Part>
        <Part title={t.teacide.change}>{f.change}</Part>
        <button type="button" class="chip-btn" aria-expanded={isOpen} aria-controls="tc-more" onClick={() => setOpen(!isOpen)}>
          {isOpen ? `${t.teacide.less} ▴` : `${t.teacide.more} ▾`}
        </button>
        {isOpen && (
          <div class="tc-more" id="tc-more">
            {shots.length > 0 && (
              <ul class="tc-evidence">
                {shots.map(({ shot, label }) => (
                  <li key={shot.id}>
                    <button type="button" class="tc-thumb" aria-label={t.teacide.openShot(`${label} ${shot.label}`)} onClick={() => onZoom(shot)}>
                      <img src={noteFileUrl(realm, shot.path)} alt="" loading="lazy" />
                    </button>
                    <span class="card-note">
                      {label} · {shot.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <dl class="tc-facts" aria-label={t.teacide.facts}>
              <dt>{t.teacide.categories[f.category]}</dt>
              <dd>
                {t.teacide.priorities[f.priority]} · {t.teacide.verifications[f.verification]} · {t.teacide.sizing(f.difficulty, f.points)}
              </dd>
            </dl>
            {f.expected !== '' && <Part title={t.teacide.expected}>{f.expected}</Part>}
            {f.why !== '' && <Part title={t.teacide.why}>{f.why}</Part>}
            {f.because !== '' && <Part title={t.teacide.because}>{f.because}</Part>}
            {f.alternatives.length > 0 && (
              <div class="tc-part">
                <h4>{t.teacide.alternatives}</h4>
                <ul>
                  {f.alternatives.map(a => (
                    <li key={a.text}>
                      {a.text}
                      {a.tradeoff !== '' && <span class="card-note"> · {a.tradeoff}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <List title={t.teacide.steps} items={f.steps} />
            {f.cause !== null && <Part title={t.teacide.cause}>{f.cause}</Part>}
            <List title={t.teacide.risks} items={f.risks} />
            <List title={t.teacide.criteria} items={f.criteria} />
            {f.test !== null && <Part title={t.teacide.test}>{f.test}</Part>}
            <List title={t.teacide.sources} items={f.sources} />
            {f.perspectives.length > 0 && <Part title={t.teacide.seenBy}>{f.perspectives.map(p => t.teacide.perspectiveNames[p]).join(', ')}</Part>}
          </div>
        )}
      </div>
      {choices.length > 0 && (
        <footer class="tc-decide" role="group" aria-label={t.teacide.decisionsLabel(f.title)}>
          <div class="tc-decide-row">
            {main.map(choice => (
              <button key={choice} type="button" class={choice === 'approved' ? 'btn tc-approve' : 'btn'} title={t.teacide.decisionHints[choice]} aria-keyshortcuts={t.teacide.decisionKeys[choice].toUpperCase()} disabled={isBusy} onClick={() => onDecide(choice)}>
                {t.teacide.decisions[choice]}
              </button>
            ))}
          </div>
          <div class="tc-decide-row">
            {choices.includes('investigate') && (
              <button type="button" class="link-btn" title={t.teacide.decisionHints.investigate} aria-keyshortcuts="I" disabled={isBusy} onClick={() => onDecide('investigate')}>
                {t.teacide.decisions.investigate}
              </button>
            )}
            <span class="card-note tc-keys">{t.teacide.keysHint}</span>
          </div>
          {problem !== null && (
            <p class="field-error" role="alert">
              {problem}
            </p>
          )}
        </footer>
      )}
    </section>
  )
}
