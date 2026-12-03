import { t } from '../../../../l10n/en'
import type { TasteRow } from '../../domain/taste_view'

// How bad Tea-cide says a finding is, in words, coloured by severity.
export const SeverityWord = ({ row }: { row: TasteRow }) => (
  <span class={`tq-sev ${row.severity ?? 'none'}`}>{row.severity === null ? t.taste.noSeverity[row.note.kind] : t.taste.severity[row.severity]}</span>
)
