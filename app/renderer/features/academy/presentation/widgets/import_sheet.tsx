import { useEffect, useState } from 'preact/hooks'

import type { AcademyPreview } from '../../../../../shared/academy'
import type { EngineApi } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { Group, Pick, Tick } from '../../../../core/widgets/field'
import { Notice, Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { dayOf } from '../../domain/academy_text'

export type ImportChoice = { kind: 'practice' } | { kind: 'quest'; id: string; leaveOut: string[] }

type Props = {
  engine: EngineApi
  realm: { key: string; name: string }
  hasPractice: boolean
  // The quest it opens on, when one was picked before.
  first?: string
  isBusy: boolean
  problem: string | null
  onImport: (choice: ImportChoice) => void
  onCancel: () => void
}

type Preview = { status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; data: AcademyPreview }

// Pick one finished quest or the practice example, see exactly what would be
// stored, and leave out what shouldn't be.
export const ImportSheet = ({ engine, realm, hasPractice, first, isBusy, problem, onImport, onCancel }: Props) => {
  const quests = useEngineRead(engine, () => engine.listAcademyQuests(realm.key), [realm.key])
  const [picked, setPicked] = useState<string | null>(first ?? null)
  const [leaveOut, setLeaveOut] = useState<readonly string[]>([])
  const [preview, setPreview] = useState<Preview>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [isTouched, setTouched] = useState(false)
  const quest = picked === null || picked === 'practice' ? null : picked

  // Ticks change what is stored, so each one asks main again; an answer for an older choice is dropped.
  useEffect(() => {
    if (quest === null) return
    let isCurrent = true
    void ask(engine, () => engine.previewAcademyImport(realm.key, quest, [...leaveOut])).then(answer => {
      if (isCurrent) setPreview(answer.ok ? { status: 'ready', data: answer.data } : { status: 'failed', message: answer.message })
    })

    return () => void (isCurrent = false)
  }, [engine, realm.key, quest, leaveOut, attempt])

  const pick = (id: string) => {
    setPicked(id)
    setLeaveOut([])
    setPreview({ status: 'loading' })
  }
  const kept = preview.status === 'ready' ? preview.data.parts.filter(p => p.state === 'present').length : 0
  const isOver = preview.status === 'ready' && preview.data.bytes > preview.data.maxBytes
  const partsError = !isTouched || quest === null || preview.status !== 'ready' ? undefined : kept === 0 ? t.academy.keepOne : isOver ? t.academy.tooBig : undefined
  const submit = () => {
    setTouched(true)
    if (isBusy || picked === null) return
    if (quest === null) onImport({ kind: 'practice' })
    else if (preview.status === 'ready' && kept > 0 && !isOver) onImport({ kind: 'quest', id: quest, leaveOut: [...leaveOut] })
  }

  return (
    <Dialog title={t.academy.importTitle} isSheet onCancel={onCancel} onSubmit={submit}>
      <Group label={t.academy.importFrom} error={isTouched && picked === null ? t.academy.questRequired : undefined}>
        {!hasPractice && <Pick name="ac-import" label={t.academy.practiceName} detail={t.academy.practiceDetail} isPicked={picked === 'practice'} onPick={() => pick('practice')} />}
        {quests.load.status === 'loading' ? (
          <p role="status">
            <Spinner /> {t.academy.readingQuests(realm.name)}
          </p>
        ) : quests.load.status === 'failed' ? (
          <Notice line={quests.load.message} onRetry={quests.retry} />
        ) : quests.load.data.length === 0 ? (
          <p class="card-note">{t.academy.noQuests(realm.name)}</p>
        ) : (
          <div class="ac-quests">
            {quests.load.data.map(q =>
              q.imported === null ? (
                <Pick key={q.id} name="ac-import" label={q.title} detail={q.finished === null ? null : dayOf(q.finished)} isPicked={picked === q.id} onPick={() => pick(q.id)} />
              ) : (
                <p key={q.id} class="card-note">
                  {t.academy.alreadyIn(q.title)}
                </p>
              ),
            )}
          </div>
        )}
      </Group>
      {quest !== null &&
        (preview.status === 'loading' ? (
          <p role="status">
            <Spinner /> {t.academy.readingPreview}
          </p>
        ) : preview.status === 'failed' ? (
          <Notice line={preview.message} onRetry={() => setAttempt(attempt + 1)} />
        ) : (
          <Group label={t.academy.keepLabel} error={partsError}>
            {preview.data.parts
              .filter(p => p.state !== 'none' && p.state !== 'unknown')
              .map(p =>
                p.state === 'secret' ? (
                  <p key={p.part} class="ac-secret">
                    ⚠ {t.academy.secretPart(p.label)}
                  </p>
                ) : (
                  <Tick
                    key={p.part}
                    label={p.label}
                    detail={p.value}
                    isTicked={p.state === 'present'}
                    onTick={() => setLeaveOut(leaveOut.includes(p.part) ? leaveOut.filter(one => one !== p.part) : [...leaveOut, p.part])}
                  />
                ),
              )}
            <p class="card-note">{t.academy.questObserved}</p>
          </Group>
        ))}
      {problem !== null && (
        <p class="field-error" role="alert">
          {problem}
        </p>
      )}
      <div class="sheet-actions">
        <button type="button" class="btn" onClick={onCancel}>
          {t.academy.cancel}
        </button>
        <button type="submit" class="btn primary">
          {isBusy ? t.academy.importing : t.academy.importDo}
        </button>
      </div>
    </Dialog>
  )
}
