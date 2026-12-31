import { useEffect, useRef, useState } from 'preact/hooks'

import type { AcademyChange, AcademyLive, AcademyModel, AcademyStanding } from '../../../../../shared/academy'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'

export type Did<T> = { ok: true; result: T } | { ok: false; message: string }

// One realm's Academy. Main answers every change with the Academy as it now
// is, so nothing is patched here; a refusal reads it again, since it usually
// means the screen was out of date.
export const useAcademy = (engine: EngineApi, realm: string) => {
  const read = useEngineRead(engine, () => engine.readAcademy(realm), [realm])
  const { refresh, adopt } = read
  const [model, setModel] = useState<AcademyModel | 'checking' | { failed: string }>('checking')
  // undefined until a step is heard, so a page opened mid-run starts from what it read.
  const [heard, setHeard] = useState<AcademyLive | null | undefined>(undefined)
  const [pending, setPending] = useState<string | null>(null)
  const isPending = useRef(false)
  const run = useRef<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => () => void (mounted.current = false), [])

  const checkModel = async () => {
    setModel('checking')
    const answer = await ask(engine, () => engine.readAcademyModel())
    if (mounted.current) setModel(answer.ok ? answer.data : { failed: answer.message })
  }
  useEffect(() => void checkModel(), [engine])
  useEffect(
    () =>
      engine.onAcademyRun(live => {
        if (live !== null) {
          setHeard(live)
          // A run that just began blocks others, and main says which.
          if (run.current !== live.run) refresh()
          run.current = live.run

          return
        }
        // The last step stays up until the result is read, so a run that ended never shows as interrupted.
        run.current = null
        void ask(engine, () => engine.readAcademy(realm)).then(answer => {
          if (!mounted.current || run.current !== null) return
          if (answer.ok) adopt(answer.data)
          else refresh()
          setHeard(null)
        })
      }),
    [engine, realm, refresh, adopt],
  )

  const act = async <T>(name: string, call: () => Promise<Reply<AcademyChange<T>>>): Promise<Did<T>> => {
    if (isPending.current) return { ok: false, message: '' }
    isPending.current = true
    setPending(name)
    const answer = await ask(engine, call)
    isPending.current = false
    if (mounted.current) {
      setPending(null)
      if (answer.ok) adopt(answer.data.view)
      else refresh()
    }

    return answer.ok ? { ok: true, result: answer.data.result } : answer
  }

  const view = read.load.status === 'ready' ? read.load.data : null
  const live = heard === undefined ? (view?.busy?.kind === 'here' ? view.busy.live : null) : heard
  // Read again whenever the records or the model it was checked against may have moved.
  const [standings, setStandings] = useState<AcademyStanding[] | { failed: string } | null>(null)
  const asked = useRef(0)
  useEffect(() => {
    if (view === null || model === 'checking') return
    const mine = (asked.current += 1)
    void ask(engine, () => engine.readAcademyStandings(realm)).then(answer => {
      if (mounted.current && asked.current === mine) setStandings(answer.ok ? answer.data : { failed: answer.message })
    })
  }, [engine, realm, view, model])
  const stop = async (run: string): Promise<string | null> => {
    const answer = await ask(engine, () => engine.stopAcademyRun(run))

    return answer.ok ? null : answer.message
  }

  // Changes nothing, so it hands nothing back to show.
  const exportAll = async () => {
    setPending('export')
    const answer = await ask(engine, () => engine.exportAcademy(realm))
    if (mounted.current) setPending(null)

    return answer
  }

  return { read, view, live, model, standings, checkModel, pending, act, stop, exportAll }
}

export type AcademyFlows = ReturnType<typeof useAcademy>
