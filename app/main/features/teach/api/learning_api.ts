import { setImmediate as nextTurn } from 'node:timers/promises'

import { QUEST_SOURCE_PREFIX } from '../../../../../hooks/features/teach/domain/constants/evidence_text'
import { OUTCOMES } from '../../../../../hooks/features/teach/domain/constants/outcomes'
import { drop, EMPTY_LEARNING, gather, isQuestId, type Learning, prune, reasonOf, setAside, settle, type Sorted, type Switch, turn } from '../../../../../hooks/features/teach/domain/services/outcomes'
import { dayKey } from '../../../../../hooks/shared/time/domain/services/time'
import type { AcademyLearning } from '../../../../shared/academy'
import type { Reply } from '../../../../shared/engine_api'
import { projectsFolder } from '../../../core/constants'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { isProjectKey } from '../../projects/api/projects_api'
import { type Scope, scopeOf, type TasksDeps } from '../../tasks/api/scope'
import { type LearningFile, learningStore } from '../data/learning_store'
import { openTeachStore } from '../data/teach_store'
import { learningView } from '../domain/academy_view'
import { SAYS } from '../domain/academy_words'

export type LearningDeps = TasksDeps & {
  // Keeps each saved file through a power cut.
  flush?: (path: string) => Promise<void>
  // Something a window shows has changed by itself.
  changed: () => void
  // Lets the rest of the app have its turn between two quests; tests stand in for it.
  breathe?: () => Promise<unknown>
}

const SWITCHES: readonly unknown[] = ['on', 'off', 'pause', 'resume'] satisfies Switch[]
const isSwitch = (v: unknown): v is Switch => SWITCHES.includes(v)

// Learning from finished quests, for realms that turned it on. It keeps facts
// and sorts them into a list for a person. It has no way to ask a model, and
// writes no evidence, lesson or approval.
export const learningApi = (d: LearningDeps) => {
  const breathe = d.breathe ?? (() => nextTurn())
  const storeOf = (realm: string) => learningStore(d, realm)
  // The sorting under way in each realm, so switching it off stops it at once.
  const sorting = new Map<string, AbortController>()
  // When each board was last read, so a heartbeat elsewhere doesn't read them all again.
  const seen = new Map<string, number | null>()

  // Looks and sorts run one after another, whoever starts them.
  let line: Promise<unknown> = Promise.resolve()
  const inLine = (work: () => Promise<void>): Promise<void> => {
    const mine = line.then(work)
    line = mine

    return mine
  }

  // Each realm with saved facts. One realm's fault is logged and never stops the next.
  const each = async (what: string, work: (realm: string, learning: Learning) => Promise<void>) => {
    for (const name of await d.host.list(projectsFolder(d.home))) {
      const realm = name.replace(/\.json$/, '')
      if (realm === name || !isProjectKey(realm)) continue
      try {
        const learning = await storeOf(realm).read()
        if (learning === 'damaged') d.log.warn(`Tea-ch's saved facts for ${realm} don't read, so it is off there`)
        else if (learning !== 'none') await work(realm, learning)
      } catch (err) {
        d.log.error(`Tea-ch couldn't ${what} ${realm}`, err)
      }
    }
  }

  // Keeps the facts of quests finished since the last look.
  const look = () =>
    inLine(() =>
      each('look at', async (realm, learning) => {
        if (!learning.isOn) return
        const stamp = await d.host.modifiedAt(`${projectsFolder(d.home)}/${realm}.json`)
        if (stamp === null || seen.get(realm) === stamp) return
        const { record } = await scopeOf(d, realm)
        let isNew = false
        await storeOf(realm).change(now => {
          const after = gather(now, record.tasks, d.now())
          isNew = after !== now

          return after
        })
        // Only once it is saved, so a look that failed is made again.
        seen.set(realm, stamp)
        if (isNew) d.changed()
      }),
    )

  // Lets old facts go, also where it is off, then sorts what is new, once a day in each realm that is on and not paused.
  const tick = () =>
    inLine(() =>
      each('sort', async (realm, was) => {
        const learning = prune(was, d.now()) === was ? was : await storeOf(realm).change(now => prune(now, d.now()))
        if (learning !== was) d.changed()
        if (!learning.isOn) return
        const day = dayKey(d.now(), d.offsetMinutes())
        if (learning.isPaused || learning.sortedOn === day) return
        const stop = new AbortController()
        sorting.set(realm, stop)
        try {
          const until = d.now() + OUTCOMES.sortMs
          const said: Sorted[] = []
          for (const outcome of learning.outcomes) {
            if (outcome.state !== 'new') continue
            await breathe()
            if (stop.signal.aborted) return
            if (d.now() > until) break
            said.push({ quest: outcome.quest, finished: outcome.finished, reason: reasonOf(outcome) })
          }
          // Whether it is still on is asked again under the lock, so a switch in another window counts too.
          await storeOf(realm).change(now => (stop.signal.aborted ? now : settle(now, said, day, new Date(d.now()).toISOString())))
          d.changed()
        } finally {
          sorting.delete(realm)
        }
      }),
    )

  const viewOf = async (scope: Scope, file: LearningFile): Promise<AcademyLearning> => {
    const learning = typeof file === 'string' ? EMPTY_LEARNING : file
    const { records } = learning.outcomes.length === 0 ? { records: [] } : await openTeachStore(d, scope.key).list('evidence')

    return learningView(learning, file === 'damaged', id => scope.record.tasks.find(t => t.id === id)?.title ?? null, id => records.some(e => e.source === QUEST_SOURCE_PREFIX + id))
  }

  const readAcademyLearning = (key: unknown): Promise<Reply<AcademyLearning>> =>
    reply(d.log, MESSAGES.readAcademyLearning, async () => {
      const scope = await scopeOf(d, key)
      const file = await storeOf(scope.key).read()
      if (typeof file === 'string' || prune(file, d.now()) === file) return viewOf(scope, file)

      // Old facts go even while it is off: nothing else would look at the file then.
      return viewOf(scope, await storeOf(scope.key).change(now => prune(now, d.now())))
    })

  const change = (key: unknown, isRight: boolean, to: (now: Learning, at: string) => Learning): Promise<Reply<AcademyLearning>> =>
    reply(d.log, MESSAGES.changeAcademyLearning, async () => {
      if (!isRight) throw new Refusal(SAYS.badValue)
      const scope = await scopeOf(d, key)

      return viewOf(scope, await storeOf(scope.key).change(now => to(now, new Date(d.now()).toISOString())))
    })

  const setAcademyLearning = (key: unknown, to: unknown): Promise<Reply<AcademyLearning>> => {
    // Before anything else: a sorting under way must not go on while this waits for the lock.
    if ((to === 'off' || to === 'pause') && typeof key === 'string') sorting.get(key)?.abort()

    return change(key, isSwitch(to), (now, at) => turn(now, to as Switch, at))
  }

  const deleteAcademyOutcomes = (key: unknown, quest: unknown): Promise<Reply<AcademyLearning>> =>
    change(key, quest === null || isQuestId(quest), (now, at) => drop(now, quest as string | null, at))

  const setAsideAcademyOutcome = (key: unknown, quest: unknown): Promise<Reply<AcademyLearning>> =>
    change(key, isQuestId(quest), now => setAside(now, quest as string))

  return { look, tick, readAcademyLearning, setAcademyLearning, deleteAcademyOutcomes, setAsideAcademyOutcome }
}
