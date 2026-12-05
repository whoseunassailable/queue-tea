import type { RealmRef } from '../../../shared/engine_api'
import { t } from '../../l10n/en'

type Props = { line: string; open: RealmRef; onOpen: (key: string) => void }

// Which records a page's figures couldn't count, in plain words, with the way
// to the realm where its record can be tried again or put right. The words
// alone, for a panel that has its own place for a note, such as an empty slot's
// hint.
export const LeftOutLine = ({ line, open, onOpen }: Props) => (
  <>
    {line}{' '}
    <button type="button" class="link-btn" onClick={() => onOpen(open.key)}>
      {t.unreadable.open(open.name)}
    </button>
  </>
)

// The same as a card's note: it goes inside the panel whose figures it
// explains, never loose on the sky between panels.
export const LeftOut = (props: Props) => (
  <p class="card-note left-out">
    <LeftOutLine {...props} />
  </p>
)
