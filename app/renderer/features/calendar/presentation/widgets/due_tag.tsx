import { hereZone } from '../../../../../shared/calendar_time'
import { t } from '../../../../l10n/en'
import { daysFrom, todayIn } from '../../domain/calendar_days'

const SOON_DAYS = 3

// The day a quest in a list is due, louder the nearer it is.
export const DueTag = ({ due, today = todayIn(hereZone(), Date.now()) }: { due: string | null; today?: string }) => {
  if (due === null) return null
  const away = daysFrom(today, due)

  return <span class={away < 0 ? 'due-tag overdue' : away <= SOON_DAYS ? 'due-tag soon' : 'due-tag'}>{t.quest.due(due, away, today)}</span>
}
