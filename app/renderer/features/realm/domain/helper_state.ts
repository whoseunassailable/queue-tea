import type { HelperId } from '../../../../../types'
import type { Answering, ChatHelper } from '../../../../shared/chat'
import type { HelperJob } from '../../../../shared/engine_api'

// What a helper is doing, from what really runs: the answer being written, its
// job, or a comparison in Tea-ch's Academy. Nothing is acted out.
export type HelperMood = 'idle' | 'thinking' | 'talking' | 'working' | 'asking' | 'learning' | 'celebrating' | 'confused' | 'stopped'
export type HelperNow = { mood: HelperMood; doing: HelperJob['doing']; realm: string | null }

const IDLE: HelperNow = { mood: 'idle', doing: null, realm: null }

// A job that ended shows for as long as it is the news, then the helper rests.
export const NEWS_MS = 10 * 60_000

export const helperNow = (id: ChatHelper, from: { answering: Answering | null; job: HelperJob | null; learningIn: string | null; now: number }): HelperNow => {
  const { answering, job, now } = from
  if (answering?.from === id) return { ...IDLE, mood: answering.text === '' ? 'thinking' : 'talking' }
  if (id === 'tea-ch') return from.learningIn === null ? IDLE : { ...IDLE, mood: 'learning', realm: from.learningIn }
  if (job === null) return IDLE
  if (job.status === 'working' && job.asks.length > 0) return { mood: 'asking', doing: null, realm: job.realm }
  if (job.status === 'working') return { mood: 'working', doing: job.doing, realm: job.realm }
  if (job.finished === null || now - job.finished > NEWS_MS) return IDLE

  return { mood: job.status === 'done' ? 'celebrating' : job.status === 'failed' ? 'confused' : 'stopped', doing: null, realm: job.realm }
}

// The drawing has six faces of its own; these are the nearest.
export const faceOf: Record<HelperMood, string> = { idle: 'idle', thinking: 'asking', talking: 'done', working: 'working', asking: 'asking', learning: 'working', celebrating: 'done', confused: 'failed', stopped: 'stopped' }
export const teapotOf = { idle: 'idle', thinking: 'thinking', talking: 'hover', working: 'working', asking: 'confused', learning: 'working', celebrating: 'success', confused: 'confused', stopped: 'idle' } as const satisfies Record<HelperMood, string>

// BrewQuest and Tea-ch take no orders of their own: BrewQuest answers for the
// board, and Tea-ch learns in its Academy.
export const jobIdOf = (id: ChatHelper): (ChatHelper & HelperId) | null => (id === 'brewquest' || id === 'tea-ch' ? null : id)

// Tea-cide works from screenshots, in its workspace.
export const orderIdOf = (id: ChatHelper): (ChatHelper & HelperId) | null => (id === 'tea-cide' ? null : jobIdOf(id))
