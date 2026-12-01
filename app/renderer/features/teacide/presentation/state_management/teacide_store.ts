import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { NoteUpload } from '../../../../../shared/note_attachments'
import type { AuditProgress, AuditSetup, EvidenceSource, FindingDecision } from '../../../../../shared/teacide'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { onTrayChanged } from './tray_news'

export type Sent = { noteId: string; title: string; count: number }

// One realm's Tea-cide: its tray, its audits and the audit under way. Every
// change is read back from main rather than patched here, so what shows is
// what is on disk. Each action answers with the message to show, or null.
export const useTeacide = (engine: EngineApi, realm: string) => {
  const read = useEngineRead(engine, () => engine.readTeacide(realm), [realm])
  const { refresh } = read
  const [progress, setProgress] = useState<AuditProgress | null>(null)
  const [isStarting, setStarting] = useState(false)
  const mounted = useRef(true)
  useEffect(() => () => void (mounted.current = false), [])

  useEffect(
    () =>
      engine.onAuditing(next => {
        if (next.key !== realm) return
        setProgress(next.done ? null : next)
        // An audit that ends while this page is open, even one started before it opened.
        if (next.done) refresh()
      }),
    [engine, realm, refresh],
  )
  useEffect(() => onTrayChanged(changed => changed === realm && refresh()), [realm, refresh])

  const after = async (call: () => Promise<{ ok: true } | { ok: false; message: string }>): Promise<string | null> => {
    const answer = await call()
    if (mounted.current) refresh()

    return answer.ok ? null : answer.message
  }

  const add = (upload: NoteUpload, label: string, source: EvidenceSource) => after(() => ask(engine, () => engine.addTeacideEvidence(realm, { upload, label, source })))
  const remove = (id: string) => after(() => ask(engine, () => engine.removeTeacideEvidence(realm, id)))
  const decide = (findingId: string, decision: FindingDecision) => after(() => ask(engine, () => engine.decideTeacideFinding(realm, findingId, decision)))

  // Waits for the whole audit; the page shows its progress meanwhile.
  const run = async (setup: AuditSetup): Promise<string | null> => {
    setStarting(true)
    setProgress({ key: realm, doing: null, steps: 0, done: false })
    const failed = await after(() => ask(engine, () => engine.runTeacideAudit(realm, setup)))
    if (mounted.current) {
      setStarting(false)
      setProgress(null)
    }

    return failed
  }

  const stop = async (): Promise<string | null> => {
    const answer = await ask(engine, () => engine.stopTeacideAudit(realm))

    return answer.ok ? null : answer.message
  }

  const send = async (): Promise<{ ok: true; sent: Sent } | { ok: false; message: string }> => {
    const answer = await ask(engine, () => engine.sendTeacideFindings(realm))
    if (mounted.current) refresh()

    return answer.ok ? { ok: true, sent: answer.data } : answer
  }

  const view = read.load.status === 'ready' ? read.load.data : null
  const isRunning = isStarting || progress !== null || view?.running === true

  return { read, view, progress, isRunning, add, remove, decide, run, stop, send }
}

export type TeacideFlows = ReturnType<typeof useTeacide>
