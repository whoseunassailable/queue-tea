import type { ChatHelper, ChatView } from '../../../../shared/chat'
import type { HelperJob } from '../../../../shared/engine_api'
import { PEOPLE } from './chat_people'

// The jobs that show in a realm's chat. A merge's work shows with its merge.
export const jobsHere = (jobs: readonly HelperJob[], realm: string): HelperJob[] => jobs.filter(job => job.realm === realm && job.status === 'working' && job.merge === null)

// Who the next words go to when no name is typed: a helper that waits for an
// answer, one that was sent to work since the last words, or else the one you
// were talking with. turn is the message after
// which that was decided, so turning it off holds until the talk moves on.
export const whoHears = (messages: ChatView['messages'], jobs: readonly HelperJob[]): { helper: ChatHelper; turn: string } | null => {
  const asking = jobs.filter(job => job.asks.length > 0)
  const only = asking.length === 1 ? asking[0] : undefined
  if (only !== undefined) return { helper: only.helper, turn: only.asks[0]?.id ?? '' }
  const last = messages.at(-1)
  const sentSince = jobs.filter(job => job.started > (last?.at ?? 0))
  const [sentNow] = sentSince.length === 1 ? sentSince : []
  if (sentNow !== undefined) return { helper: sentNow.helper, turn: `${sentNow.helper}-${sentNow.started}` }
  if (last === undefined) return null
  const sent = last.card?.action.kind === 'send' && last.card.state === 'done' ? last.card.action.helper : null

  return { helper: sent ?? (last.from === 'you' ? (last.to ?? 'brewquest') : last.from), turn: last.id }
}

// The helper the words in the box begin with, as in "@Tea-DD look".
export const namedFirst = (text: string): ChatHelper | null => {
  const typed = text.trimStart().toLowerCase()

  return PEOPLE.find(({ name }) => [name, name.replaceAll(' ', '-')].some(one => typed.startsWith(`@${one.toLowerCase()}`) && !/^[\p{L}\p{N}_-]/u.test(typed.slice(one.length + 1))))?.id ?? null
}
