import { useEffect, useState } from 'preact/hooks'

import type { AcademyLive, AcademyView } from '../../../../../shared/academy'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { HelperBot } from '../../../guild/presentation/widgets/helper_bot'

// The most useful thing to say about the realm, the first that is true.
const lineOf = (view: AcademyView): string => {
  const waiting = view.lessons.filter(l => l.status === 'draft').length
  if (waiting > 0) return t.academy.card.waiting(waiting)
  if (view.lessons.length > 0) return t.academy.card.lessons(view.lessons.length)

  return view.evidence.length > 0 ? t.academy.card.noLesson(view.evidence.length) : t.academy.card.nothing
}

const NOTHING: Reply<null> = { ok: true, data: null }

// Tea-ch in the Guild Hall: no order box, since it learns from evidence. Stop
// shows whenever a comparison runs, whichever realm is picked, or none.
export const TeachCard = ({ engine, realm }: { engine: EngineApi; realm: { key: string; name: string } | null }) => {
  const read = useEngineRead<AcademyView | null>(engine, () => (realm === null ? Promise.resolve(NOTHING) : engine.readAcademy(realm.key)), [realm?.key])
  const { refresh } = read
  const [live, setLive] = useState<AcademyLive | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => {
    let hasHeard = false
    const stopListening = engine.onAcademyRun(next => {
      hasHeard = true
      setLive(next)
      if (next === null) refresh()
    })
    void ask(engine, () => engine.readAcademyRun()).then(answer => {
      if (!hasHeard && answer.ok) setLive(answer.data)
    })

    return () => {
      hasHeard = true
      stopListening()
    }
  }, [engine, refresh])

  const view = read.load.status === 'ready' ? read.load.data : null
  const isStuck = live === null && (read.load.status === 'failed' || view?.busy?.kind === 'interrupted')
  const mood = live !== null ? 'working' : isStuck ? 'failed' : 'idle'
  const says =
    live !== null
      ? live.key !== realm?.key
        ? t.academy.busyHere(live.realm)
        : live.phase === 'stopping'
          ? t.academy.stopping
          : live.phase === 'starting'
            ? t.academy.card.starting
            : t.academy.card.comparing(live.pair, live.pairs)
      : read.load.status === 'failed'
        ? t.academy.card.failed
        : realm === null
          ? t.academy.card.noRealm
          : view === null
            ? t.academy.card.reading
            : view.busy?.kind === 'interrupted'
              ? t.academy.interrupted
              : lineOf(view)
  const isWaiting = live !== null || (realm !== null && read.load.status === 'loading')

  const stop = async () => {
    if (live === null) return
    const answer = await ask(engine, () => engine.stopAcademyRun(live.run))
    setProblem(answer.ok ? null : answer.message)
  }

  return (
    <article class="member panel learn" aria-labelledby="tea-ch-name">
      <div class="m-top">
        <span class={`portrait ${mood}`}>
          <HelperBot id="tea-ch" mood={mood} />
          <span class="steam" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </span>
        <div>
          <h2 class="m-name" id="tea-ch-name">
            {t.academy.card.name}
          </h2>
          <span class="m-class">{t.academy.role}</span> <span class={`m-state ${mood}`}>{t.guild.states[mood]}</span>
        </div>
      </div>
      <div class={`bubble ${mood}`} aria-live="polite">
        <p class={isWaiting ? 'bubble-now' : undefined}>
          {isWaiting && <Spinner />}
          <span>{says}</span>
        </p>
      </div>
      <p class="m-desc">{t.academy.card.summary}</p>
      <div class="m-order">
        <p class="card-note">{t.academy.card.noOrder}</p>
        {problem !== null && (
          <p class="field-error" role="alert">
            {problem}
          </p>
        )}
        <p class="m-send">
          {live !== null && (
            <button type="button" class="btn" disabled={live.phase === 'stopping'} onClick={() => void stop()}>
              {live.phase === 'stopping' ? t.academy.stopping : t.academy.stop}
            </button>
          )}
          <a href={hrefOf(ROUTES.guildAcademy)}>{t.academy.open} ›</a>
        </p>
      </div>
    </article>
  )
}
