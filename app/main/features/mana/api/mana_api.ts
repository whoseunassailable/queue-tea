import { readOptions } from '../../../../../hooks/core/session/options'
import { currentTask } from '../../../../../hooks/shared/records/domain/services/queue_rules'
import { sessionsRepositoryImpl } from '../../../../../hooks/shared/sessions/data/repositories/sessions_repository_impl'
import { dayKey } from '../../../../../hooks/shared/time/domain/services/time'
import type { ManaView, Reply } from '../../../../shared/engine_api'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { dayTimeOf } from '../../chronicle/domain/chronicle'
import { scanRecords } from '../../projects/data/projects_source'
import { sessionsIn } from '../../projects/domain/project_views'
import { linesSince } from '../../tasks/api/detail_api'
import { scopeOf } from '../../tasks/api/scope'
import type { TasksDeps } from '../../tasks/api/scope'
import { activeOf, allowanceOf } from '../domain/mana'

// Right now: the allowance, which belongs to the account and not to a realm;
// today's time, in this realm or in every realm that reads; and this realm's
// quest in hand.
export const readMana = (d: TasksDeps, key: unknown, scope: unknown): Promise<Reply<ManaView>> =>
  reply(d.log, MESSAGES.readMana, async () => {
    if (scope !== 'realm' && scope !== 'all') throw new Refusal(MESSAGES.badValue)
    const initial = await scopeOf(d, key)
    const here = await scopeOf(d, key, currentTask(initial.record.tasks)?.id)
    const now = d.now()
    const today = dayKey(now, d.offsetMinutes())
    const sessions = await sessionsRepositoryImpl(d.host, d.home).list()
    const records = scope === 'realm' ? [here.record] : (await scanRecords(d.host, d.home, d.log)).flatMap(s => (s.kind === 'readable' ? [s.record] : []))
    const current = currentTask(here.record.tasks)

    return {
      today: dayTimeOf(records, today),
      active: current === null ? null : activeOf(current),
      allowance: allowanceOf(sessions, now),
      options: sessionsIn(sessions, here.ctx.projectPath, now)[0]?.options ?? readOptions({}),
      lines: await linesSince(d, here, current?.startCommit ?? null),
    }
  })
