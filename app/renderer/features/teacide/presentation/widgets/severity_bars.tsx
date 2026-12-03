import type { Severity } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'

const FILLED: Record<Severity, number> = { critical: 3, high: 3, medium: 2, low: 1 }

// Three bars, filled by how severe a finding is, and critical marked apart.
// The level's word sits beside them ('shown'), is for screen readers alone
// ('sr'), or is left to the caller, which already says it ('none').
export const SeverityBars = ({ severity, word = 'sr' }: { severity: Severity; word?: 'shown' | 'sr' | 'none' }) => (
  <span class={`tc-bars ${severity}`}>
    <span aria-hidden="true">
      {severity === 'critical' ? '◆' : ''}
      {'▮'.repeat(FILLED[severity])}
      {'▯'.repeat(3 - FILLED[severity])}
    </span>
    {word !== 'none' && <span class={word === 'shown' ? 'tc-sev-word' : 'sr'}>{t.teacide.severityWords[severity]}</span>}
  </span>
)
