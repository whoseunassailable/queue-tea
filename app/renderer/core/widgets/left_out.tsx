import type { RealmRef } from '../../../shared/engine_api'
import { t } from '../../l10n/en'

// Which records a page's figures couldn't count, in plain words, with the way
// to the realm where its record can be tried again or put right.
export const LeftOut = ({ line, open, onOpen }: { line: string; open: RealmRef; onOpen: (key: string) => void }) => (
  <p class="hint">
    {line}{' '}
    <button type="button" class="link-btn" onClick={() => onOpen(open.key)}>
      {t.unreadable.open(open.name)}
    </button>
  </p>
)
