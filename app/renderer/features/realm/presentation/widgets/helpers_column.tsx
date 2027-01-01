import { useEffect, useState } from 'preact/hooks'

import type { HelperId } from '../../../../../../types'
import type { AcademyLive } from '../../../../../shared/academy'
import { CHAT_HELPERS } from '../../../../../shared/chat'
import type { Answering, ChatHelper } from '../../../../../shared/chat'
import type { EngineApi } from '../../../../../shared/engine_api'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import { ask } from '../../../../core/api/engine_client'
import { SKY_CHECK_MS } from '../../../../core/constants/constants'
import { MenuButton } from '../../../../core/widgets/menu_button'
import type { MenuItem } from '../../../../core/widgets/menu_button'
import { Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { CHAT_NAMES } from '../../../chat/domain/chat_people'
import type { useHelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { helperNow, jobIdOf, orderIdOf } from '../../domain/helper_state'
import { AboutDialog } from './about_dialog'
import { HelperFace } from './helper_face'
import { MemoriesDialog } from './memories_dialog'
import { OrderDialog } from './order_dialog'

type Props = {
  engine: EngineApi
  realm: { key: string; name: string }
  answering: Answering | null
  jobs: ReturnType<typeof useHelperJobs>
  onCall: (helper: ChatHelper) => void
  onCopy: (text: string) => void
  onProblem: (message: string) => void
}

// The realm's helpers. Pressing one puts its name in the chat box; what it
// does and says then comes in the chat.
export const HelpersColumn = ({ engine, realm, answering, jobs, onCall, onCopy, onProblem }: Props) => {
  const [learning, setLearning] = useState<AcademyLive | null>(null)
  const [ordering, setOrdering] = useState<(ChatHelper & HelperId) | null>(null)
  const [recalling, setRecalling] = useState<ChatHelper | null>(null)
  const [meeting, setMeeting] = useState<ChatHelper | null>(null)
  // A job's news grows old by itself.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    // What it says while we ask is newer than the answer.
    let hasHeard = false
    const stopListening = engine.onAcademyRun(live => {
      hasHeard = true
      setLearning(live)
    })
    void ask(engine, () => engine.readAcademyRun()).then(answer => {
      if (!hasHeard && answer.ok) setLearning(answer.data)
    })

    return () => {
      hasHeard = true
      stopListening()
    }
  }, [engine])
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), SKY_CHECK_MS)

    return () => clearInterval(timer)
  }, [])
  const say = async (work: Promise<string | null>) => {
    const failed = await work
    if (failed !== null) onProblem(failed)
  }
  const stopLearning = async (live: AcademyLive): Promise<string | null> => {
    const answer = await ask(engine, () => engine.stopAcademyRun(live.run))

    return answer.ok ? null : answer.message
  }

  return (
    <aside class="rw-helpers panel" aria-label={t.realm.helpers}>
      <h2>{t.realm.helpers}</h2>
      {jobs.read.load.status === 'failed' && <Failed message={jobs.read.load.message} onRetry={jobs.read.retry} />}
      <ul>
        {CHAT_HELPERS.map(id => {
          const jobId = jobIdOf(id)
          const job = jobId === null ? null : jobs.jobOf(jobId)
          const { mood, doing, realm: where } = helperNow(id, { answering, job, learningIn: learning?.key ?? null, now: Math.max(now, job?.finished ?? 0) })
          const line = mood === 'confused' && job !== null && job.merge !== null ? t.realm.stuckMerge : mood === 'idle' ? t.realm.roleLine(t.realm.roles[id], t.realm.moods.idle) : doing === null ? t.realm.moods[mood] : t.guild.doing(doing.kind, doing.target)
          const orderId = orderIdOf(id)
          const choices: MenuItem[] = [
            { key: 'about', label: t.realm.about(CHAT_NAMES[id]), onPick: () => setMeeting(id) },
            ...(orderId !== null && job?.status !== 'working' ? [{ key: 'order', label: t.realm.order, onPick: () => setOrdering(orderId) }] : []),
            ...(job?.status === 'failed' || job?.status === 'stopped' ? [{ key: 'again', label: t.realm.again, onPick: () => void say(jobs.retry(job)) }] : []),
            { key: 'memories', label: t.realm.memories, onPick: () => setRecalling(id) },
            ...(id === 'tea-ch' ? [{ key: 'academy', label: t.academy.open, onPick: () => (window.location.hash = hrefOf(ROUTES.academy)) }] : []),
            ...(id === 'tea-cide' ? [{ key: 'teacide', label: t.guild.openWorkspace, onPick: () => (window.location.hash = hrefOf(ROUTES.teacide)) }] : []),
            ...(jobId !== null && job?.status === 'working' ? [{ key: 'stop', label: t.realm.stopJob, isAfterBreak: true, onPick: () => void say(jobs.stop(jobId)) }] : []),
            ...(id === 'tea-ch' && learning !== null && learning.phase !== 'stopping' ? [{ key: 'stop', label: t.realm.stopLearning, isAfterBreak: true, onPick: () => void say(stopLearning(learning)) }] : []),
          ]

          return (
            <li key={id} class={`rw-helper ${mood}`}>
              <button type="button" class="rw-call" aria-label={t.realm.call(CHAT_NAMES[id], line)} onClick={() => onCall(id)}>
                <span class="rw-face" aria-hidden="true"><HelperFace id={id} mood={mood} size={48} /></span>
                <span class="rw-name">
                  <b>{CHAT_NAMES[id]}</b>
                  <small title={line}>{where !== null && where !== realm.key ? t.realm.elsewhere(line) : line}</small>
                </span>
              </button>
              <MenuButton label="⋯" ariaLabel={t.realm.moreFor(CHAT_NAMES[id])} choices={choices} />
            </li>
          )
        })}
      </ul>
      {ordering !== null && <OrderDialog helper={ordering} onSend={order => jobs.send(realm.key, ordering, order)} onClose={() => setOrdering(null)} />}
      {meeting !== null && <AboutDialog helper={meeting} onCopy={onCopy} onClose={() => setMeeting(null)} />}
      {recalling !== null && <MemoriesDialog engine={engine} realm={realm} helper={recalling} onClose={() => setRecalling(null)} />}
    </aside>
  )
}
