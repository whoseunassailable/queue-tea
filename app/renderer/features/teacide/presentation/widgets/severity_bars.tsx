import type { Severity } from '../../../../../shared/teacide'
import { t } from '../../../../l10n/en'

const FILLED: Record<Severity, number> = { critical: 3, high: 3, medium: 2, low: 1 }

// Three bars, filled by how severe a finding is; the words are for screen readers.
export const SeverityBars = ({ severity }: { severity: Severity }) => (
  <span class={`tc-bars ${severity}`}>
    <span aria-hidden="true">{'▮'.repeat(FILLED[severity])}{'▯'.repeat(3 - FILLED[severity])}</span>
    <span class="sr">{t.teacide.severities[severity]}</span>
  </span>
)
