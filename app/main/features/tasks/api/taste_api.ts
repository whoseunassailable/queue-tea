import type { TasteChoice } from '../../../../../types'
import { decideTasteUseCase } from '../../../../../hooks/features/tasks/domain/usecases/helpers_run'
import { realmKeyOf, shotsFolder } from '../../../../../hooks/shared/records/domain/services/taste_test'
import type { Reply, TasteShot } from '../../../../shared/engine_api'
import { MESSAGES } from '../../../core/messages'
import { Refusal, reply } from '../../../core/reply'
import { readShots } from '../data/taste_shots'
import { questIdOf } from '../domain/task_input'
import { edit, scopeOf } from './scope'
import type { TasksDeps } from './scope'

const CHOICES: readonly TasteChoice[] = ['fix', 'child', 'later', 'skip', 'again']

const indexOf = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 7) throw new Refusal(MESSAGES.badValue)

  return value
}

const choiceOf = (value: unknown): TasteChoice | null => {
  if (value === null) return null
  if (!CHOICES.includes(value as TasteChoice)) throw new Refusal(MESSAGES.badValue)

  return value as TasteChoice
}

// Rohan's decision on one of Tea-cide's notes on a quest, or null to undo it.
export const decideTaste = (d: TasksDeps, key: unknown, taskId: unknown, index: unknown, choice: unknown) =>
  edit(d, key, MESSAGES.decideTaste, ({ deps }) => {
    const picked = choiceOf(choice)

    return decideTasteUseCase(deps, questIdOf(taskId), indexOf(index), picked === null ? null : { choice: picked, at: new Date(d.now()).toISOString() })
  })

// The screenshots of one of Tea-cide's rounds on a quest.
export const readTasteShots = (d: TasksDeps, key: unknown, taskId: unknown, round: unknown): Promise<Reply<TasteShot[]>> =>
  reply(d.log, MESSAGES.readTasteShots, async () => {
    const scope = await scopeOf(d, key)
    if (typeof round !== 'number' || !Number.isInteger(round) || round < 1 || round > 9) throw new Refusal(MESSAGES.badValue)

    return readShots(shotsFolder(d.home, realmKeyOf(scope.ctx.file), questIdOf(taskId), round))
  })
