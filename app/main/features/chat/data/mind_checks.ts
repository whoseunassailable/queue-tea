import type { Minds } from '../../../../shared/chat'
import type { Logger } from '../../../core/logger'
import type { ProcessResult, streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import type { Program } from './chatgpt_talk'

const WAIT_MS = 20_000
type Deps = { stream: typeof streamProcess; log: Logger; home: string; codex: () => Promise<Program | null>; models: () => Promise<unknown[] | null>; hasOllama: () => Promise<boolean> }

const stateOf = ({ exitCode, stderr, timedOut }: ProcessResult): Minds['claude'] => {
  if (exitCode === 0) return 'ready'
  if (timedOut === true) return 'unknown'

  return exitCode === 127 || /ENOENT|not recognized/i.test(stderr) ? 'missing' : 'signedOut'
}

// Who can answer now. Each program is asked only whether somebody is signed in:
// no words go anywhere, and nothing counts against a plan.
export const mindChecks = (d: Deps) => async (): Promise<Minds> => {
  const ask = (argv: string[], env: NodeJS.ProcessEnv = {}) => d.stream(d.log, { argv, cwd: d.home, timeoutMs: WAIT_MS, env: { PATH: checkPath(d.home, process.env.PATH), ...env } })
  const local = async (): Promise<Minds['local']> => {
    const models = await d.models()
    if (models !== null) return models.length > 0 ? 'ready' : 'empty'

    return (await d.hasOllama()) ? 'stopped' : 'missing'
  }
  const chatgpt = async (): Promise<Minds['chatgpt']> => {
    const program = await d.codex()

    return program === null ? 'missing' : stateOf(await ask([...program.argv, 'login', 'status'], program.env))
  }
  const [claude, gpt, here] = await Promise.all([ask(['claude', 'auth', 'status']).then(stateOf), chatgpt(), local()])

  return { claude, chatgpt: gpt, local: here }
}
