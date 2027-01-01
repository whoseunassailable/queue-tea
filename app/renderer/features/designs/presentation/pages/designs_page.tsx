import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'

import { folderOf, isOpen } from '../../../../../shared/designs'
import type { DesignComment, DesignRead, DesignsView, VersionRow, VersionView } from '../../../../../shared/designs'
import type { EngineApi } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import type { Answer } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { DETAIL_IS_PAGE_BELOW } from '../../../../core/constants/constants'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { ActionLine, Empty, Failed, Loading, Notice } from '../../../../core/widgets/states'
import { useWindowWidth } from '../../../../core/widgets/window_width'
import { t } from '../../../../l10n/en'
import type { Workspace } from '../../../workspace/state_management/workspace_store'
import { nextFormOf, questOfNext, validateNext } from '../../domain/design_forms'
import type { Names, NextForm } from '../../domain/design_forms'
import { BrokenFile, DesignCard } from '../widgets/design_card'
import type { CardRead } from '../widgets/design_card'
import { DesignEditor, Neighbours } from '../widgets/design_editor'
import type { LeftUnsaved } from '../state_management/use_autosave'
import { NextVersionSheet } from '../widgets/next_version_sheet'
import { VersionMenu, VersionRail } from '../widgets/version_rail'
import '../designs.css'

type Say = Workspace['say']
type Filed = { form: NextForm; count: number }

// Labels a new version can't take: the folders on disk and the ones already coming.
const takenOf = (view: DesignsView) => [...view.versions.map(v => v.folder), ...view.coming.map(c => folderOf(c.label))]

// What was filed, and the way to the quest.
const FiledNote = ({ filed, onQuest }: { filed: Filed; onQuest: (title: string) => void }) => (
  <div class="note panel dz-filed" role="status">
    <b>{filed.form.from === null ? t.designs.firstFiledTitle : t.designs.filedTitle}</b>
    <button type="button" class="link-btn" onClick={() => onQuest(filed.form.title)}>
      {filed.form.title.trim()} · {t.designs.queued}
    </button>
    <p class="sub">{filed.form.from === null ? t.designs.firstFiledLine : t.designs.filedLine(filed.count, filed.form.label.trim())}</p>
  </div>
)

// A design read once when it opens: a later read would throw away its undo
// history, so only Load the new one reads it again.
type Step = (() => void) | null

const EditorLoader = ({ engine, realm, row, id, version, onBack, onPrevious, onNext, onComments, onCopied, onSay }: { engine: EngineApi; realm: string; row: VersionRow; id: string; version: VersionView; onBack: () => void; onPrevious: Step; onNext: Step; onComments: (comments: DesignComment[]) => void; onCopied: (name: string) => void; onSay: Say }) => {
  const [reads, setReads] = useState(0)
  const [load, setLoad] = useState<{ status: 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; data: DesignRead }>({ status: 'loading' })
  useEffect(() => {
    let isCurrent = true
    setLoad({ status: 'loading' })
    void ask(engine, () => engine.readDesign(realm, row.folder, id)).then(answer => {
      if (isCurrent) setLoad(answer.ok ? { status: 'ready', data: answer.data } : { status: 'failed', message: answer.message })
    })

    return () => {
      isCurrent = false
    }
  }, [engine, realm, row.folder, id, reads])
  const again = () => setReads(n => n + 1)
  // Left before its last edits were saved: a toast says so on whatever page is
  // next, with the way to keep them.
  const sayUnsaved = (left: LeftUnsaved) => {
    const { name } = left.scene
    const keepCopy = async () => {
      const answer = await ask(engine, () => engine.saveDesignCopy(realm, row.folder, id, left.scene))
      onSay(answer.ok ? { tone: 'success', text: t.designs.savedCopy(name) } : { tone: 'error', text: answer.message, action: { label: t.failed.tryAgain, run: () => void keepCopy() } })
    }
    if (left.kind === 'failed') onSay({ tone: 'error', text: t.designs.leftUnsaved(name, left.message), action: { label: t.failed.tryAgain, run: left.again } })
    else onSay({ tone: 'error', text: t.designs.leftChanged(name), action: { label: t.designs.saveMine, run: () => void keepCopy() } })
  }
  const comment = async (call: () => ReturnType<EngineApi['addDesignComment']>): Promise<Answer<unknown>> => {
    const answer = await ask(engine, call)
    if (answer.ok) onComments(answer.data)

    return answer
  }

  if (load.status === 'loading') return <Loading line={t.designs.readingDesign(id)} />
  if (load.status === 'failed') return <Failed message={load.message} onRetry={again} />
  if (load.data.kind === 'broken') {
    return (
      <div class="dz-page">
        <button type="button" class="link-btn" onClick={onBack}>
          {t.designs.back(row.label)}
        </button>
        <Neighbours onPrevious={onPrevious} onNext={onNext} />
        <div class="panel panel-pad">
          <BrokenFile
            title={t.designs.brokenTitle(id)}
            problem={load.data.problem}
            onRetry={again}
            onRestore={async () => {
              const answer = await ask(engine, () => engine.restoreDesignFile(realm, row.folder, id))
              if (answer.ok) again()

              return answer.ok ? null : answer.message
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <DesignEditor
      key={reads}
      engine={engine}
      realm={realm}
      folder={row.folder}
      label={row.label}
      id={id}
      scene={load.data.scene}
      stamp={load.data.stamp}
      comments={version.comments}
      commentsProblem={version.commentsProblem}
      onBack={onBack}
      onPrevious={onPrevious}
      onNext={onNext}
      onReload={again}
      onCopied={onCopied}
      onLeftUnsaved={sayUnsaved}
      onAddComment={input => comment(() => engine.addDesignComment(realm, row.folder, input))}
      onSetComment={(commentId, isResolved) => comment(() => engine.setDesignComment(realm, row.folder, commentId, isResolved))}
    />
  )
}

type ApprovalState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'failed'; message: string }

// A version's approval: who approved it and when, and the button that
// approves or withdraws it. A failure shows beside the button, which tries again.
const ApprovalRow = ({ engine, realm, row, noneOpens, onChanged }: { engine: EngineApi; realm: string; row: VersionRow; noneOpens: boolean; onChanged: () => void }) => {
  const [state, setState] = useState<ApprovalState>({ kind: 'idle' })
  const isApproved = row.approved !== null
  const toggle = async () => {
    setState({ kind: 'saving' })
    const answer = await ask(engine, () => engine.setDesignApproval(realm, row.folder, !isApproved))
    setState(answer.ok ? { kind: 'idle' } : { kind: 'failed', message: answer.message })
    if (answer.ok) onChanged()
  }

  return (
    <div class="dz-approval">
      <p class="sub">{row.approved !== null ? <b>{t.designs.approvedLine(row.approved.by, row.approved.at)}</b> : noneOpens ? t.designs.noneOpens : t.designs.notApprovedLine}</p>
      {(isApproved || !noneOpens) && (
        <button type="button" class="btn" disabled={state.kind === 'saving'} onClick={() => void toggle()}>
          {state.kind === 'saving' ? t.designs.approving : isApproved ? t.designs.withdrawApproval : t.designs.approve}
        </button>
      )}
      {isApproved && noneOpens && <p class="sub">{t.designs.noneOpens}</p>}
      {state.kind === 'failed' && (
        <p class="field-error" role="alert">
          {state.message}
        </p>
      )}
    </div>
  )
}

type ScopeProps = {
  engine: EngineApi
  realm: string
  name: string
  row: VersionRow
  view: DesignsView
  rail: ComponentChildren
  filed: Filed | null
  onFiled: (filed: Filed) => void
  onChanged: () => void
  onQuest: (title: string) => void
  onSay: Say
}

// One version: its page of cards, or one of its designs open in the editor.
const VersionScope = ({ engine, realm, name, row, view, rail, filed, onFiled, onChanged, onQuest, onSay }: ScopeProps) => {
  const version = useEngineRead<VersionView>(engine, () => engine.readDesignVersion(realm, row.folder), [realm, row.folder])
  const [open, setOpen] = useState<string | null>(null)
  const [names, setNames] = useState<Names>({})
  const [reads, setReads] = useState<Record<string, CardRead>>({})
  const [sheet, setSheet] = useState<NextForm | null>(null)
  const [needComment, setNeedComment] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  if (version.load.status !== 'ready') {
    return (
      <div class="dz">
        {rail}
        <ReadView read={version} line={t.designs.loading}>
          {() => null}
        </ReadView>
      </div>
    )
  }
  const data = version.load.data
  const adoptComments = (comments: DesignComment[]) => {
    version.adopt({ ...data, comments })
    onChanged()
  }
  if (open !== null) {
    const at = data.designs.indexOf(open)
    const stepTo = (to: number): Step => (at >= 0 && to >= 0 && to < data.designs.length ? () => setOpen(data.designs[to]!) : null)

    return (
      // Keyed by design, so moving on unmounts the editor (saving what's waiting
      // under the design left) before the next one is read.
      <EditorLoader
        key={open}
        engine={engine}
        realm={realm}
        row={row}
        id={open}
        version={data}
        onPrevious={stepTo(at - 1)}
        onNext={stepTo(at + 1)}
        onBack={() => {
          setOpen(null)
          version.refresh()
          onChanged()
        }}
        onComments={adoptComments}
        onSay={onSay}
        onCopied={designName => {
          setCopied(t.designs.savedCopy(designName))
          version.refresh()
        }}
      />
    )
  }
  const openCount = data.comments.filter(isOpen).length
  const commented = new Set(data.comments.filter(isOpen).map(c => c.design)).size
  const taken = takenOf(view)
  const noneOpens = data.designs.length > 0 && data.designs.every(id => reads[id] === 'broken')
  const stillReading = data.designs.some(id => reads[id] === undefined)
  const next = nextFormOf(name, { label: row.label, folder: row.folder }, data.comments, names, taken)

  return (
    <div class="dz">
      {rail}
      <section class="dz-main">
        {version.note !== null && (
          <p class="note panel" role="status">
            {version.note}
          </p>
        )}
        <header class="dz-head panel">
          <div class="dz-head-in">
            <div>
              <h2>{row.label}</h2>
              <p class="sub">
                <b>{t.designs.by(row.by)}</b> · {t.designs.meta(row.made, row.from, data.designs.length)}
              </p>
              <ApprovalRow engine={engine} realm={realm} row={row} noneOpens={noneOpens} onChanged={onChanged} />
            </div>
            {!noneOpens && <div class="dz-next">
              <button
                type="button"
                class="btn primary"
                onClick={() => {
                  setNeedComment(openCount === 0)
                  if (openCount > 0) setSheet(next)
                }}
              >
                {t.designs.nextVersion}
              </button>
              {needComment && openCount === 0 ? (
                <p class="field-error" role="alert">
                  {t.designs.needComment}
                </p>
              ) : (
                <p class="sub">{stillReading ? t.designs.stillReading : openCount > 0 ? t.designs.nextLine(openCount, commented, next.label) : t.designs.noOpenLine}</p>
              )}
            </div>}
          </div>
        </header>
        {filed !== null && filed.form.from?.folder === row.folder && <FiledNote filed={filed} onQuest={onQuest} />}
        {copied !== null && (
          <p class="note panel" role="status">
            {copied}
          </p>
        )}
        {data.designs.length === 0 && <p class="hint panel panel-pad">{t.designs.noDesigns}</p>}
        <div class="dz-cards">
          {data.designs.map(id => (
            <DesignCard
              key={id}
              engine={engine}
              realm={realm}
              folder={row.folder}
              id={id}
              comments={data.comments}
              onOpen={() => setOpen(id)}
              onRead={(design, state, found) => {
                setReads(was => (was[design] === state ? was : { ...was, [design]: state }))
                if (found !== null) setNames(was => ({ ...was, [design]: found }))
              }}
            />
          ))}
        </div>
      </section>
      {sheet !== null && (
        <NextVersionSheet
          realm={name}
          first={sheet}
          taken={taken}
          comments={data.comments}
          names={names}
          uncommitted={data.uncommitted}
          onFile={async form => {
            // The rail can be stale (a version merged while this was open), and main refuses a
            // taken label only after the quest is filed, so check the label against a fresh read.
            const fresh = await ask(engine, () => engine.readDesigns(realm))
            if (!fresh.ok) return { filed: fresh, marked: null }
            const labelError = validateNext(form, takenOf(fresh.data)).label
            if (labelError !== undefined) return { filed: { ok: false, message: labelError }, marked: null }
            const filedQuest = await ask(engine, () => engine.fileQuest(realm, questOfNext(form)))
            if (!filedQuest.ok || form.from === null) return { filed: filedQuest, marked: null }
            const marked = await ask(engine, () => engine.sendDesignComments(realm, row.folder, { label: form.label.trim(), quest: form.title.trim() }))

            return { filed: filedQuest, marked }
          }}
          onMarkAgain={form => ask(engine, () => engine.sendDesignComments(realm, row.folder, { label: form.label.trim(), quest: form.title.trim() }))}
          onDone={form => {
            setSheet(null)
            onFiled({ form, count: openCount })
            version.refresh()
            onChanged()
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  )
}

// A version that doesn't read, where its page would be.
const BrokenVersion = ({ engine, realm, row, others, rail, onChanged }: { engine: EngineApi; realm: string; row: VersionRow; others: number; rail: ComponentChildren; onChanged: () => void }) => {
  const [failure, setFailure] = useState<string | null>(null)
  const problem = row.problem!

  return (
    <div class="dz">
      {rail}
      <section class="dz-main">
        <div class="panel panel-pad dz-broken" role="alert">
          <h2>{t.designs.versionBrokenTitle(row.label)}</h2>
          <p>{t.designs.versionBrokenLine(problem.detail)}</p>
          <code>{problem.file}</code>
          <p>{problem.backupAt === null ? t.designs.fixLine : `${t.designs.fixLine} ${t.designs.backupLine(problem.backupAt)}`}</p>
          <div class="dz-broken-acts">
            <button type="button" class="btn" onClick={onChanged}>
              {t.failed.tryAgain}
            </button>
            {problem.backupAt !== null && (
              <button
                type="button"
                class="btn"
                onClick={async () => {
                  const answer = await ask(engine, () => engine.restoreDesignFile(realm, row.folder, 'version'))
                  setFailure(answer.ok ? null : answer.message)
                  if (answer.ok) onChanged()
                }}
              >
                {t.designs.useLastGood}
              </button>
            )}
          </div>
          {failure !== null && <p class="field-error">{failure}</p>}
          {others > 0 && <p class="sub">{t.designs.othersWork(others)}</p>}
        </div>
      </section>
    </div>
  )
}

export const DesignsPage = ({ engine, realm, name, onQuest, onSay }: { engine: EngineApi; realm: string; name: string; onQuest: (title: string) => void; onSay: Say }) => {
  const onMac = useOnMac()
  const list = useEngineRead<DesignsView>(engine, () => engine.readDesigns(realm), [realm])
  const [chosen, setChosen] = useState<string | null>(null)
  const [filed, setFiled] = useState<Filed | null>(null)
  const [sheet, setSheet] = useState<NextForm | null>(null)
  const [showFailure, setShowFailure] = useState<string | null>(null)
  const isNarrow = useWindowWidth() < DETAIL_IS_PAGE_BELOW
  useEffect(() => {
    setChosen(null)
    setFiled(null)
  }, [realm])
  // Claude or a merge may have changed docs/designs while the window was away.
  useEffect(() => {
    window.addEventListener('focus', list.refresh)

    return () => window.removeEventListener('focus', list.refresh)
  }, [list.refresh])

  const show = async () => {
    const answer = await ask(engine, () => engine.showDesigns(realm))
    setShowFailure(answer.ok ? null : answer.message)
  }
  const view = list.load.status === 'ready' ? list.load.data : null
  const isFirst = view !== null && view.versions.length === 0
  // The first version is filed from here; a later one from its version's Next version.
  const fileFirst = () => view !== null && setSheet(nextFormOf(name, null, [], {}, view.coming.map(c => folderOf(c.label))))
  const fileButton = (
    <button type="button" class="btn primary" onClick={fileFirst}>
      {t.designs.fileDesignQuest}
    </button>
  )
  const header = (
    <PageHeader
      title={t.designs.title}
      meta={view === null ? name : t.designs.pageMeta(name, view.versions.length, view.coming.length)}
      actions={
        <>
          <button type="button" class="btn" onClick={() => void show()}>
            {t.designs.showInFinder(onMac)}
          </button>
          {/* Under the empty text until one is filed, whose note takes its place. */}
          {isFirst && filed !== null && fileButton}
        </>
      }
      tools={showFailure !== null && <Notice line={showFailure} onRetry={() => void show()} />}
    />
  )

  if (list.load.status === 'failed') {
    // Show in Finder stays in the header, so the slot only offers Try again.
    return (
      <main class="page dz-page">
        {header}
        <Failed isSlot title={t.designs.failedTitle(name)} message={list.load.message} onRetry={list.retry} />
      </main>
    )
  }
  if (view === null) {
    return (
      <main class="page dz-page">
        {header}
        <ReadView read={list} line={t.designs.loading}>
          {() => null}
        </ReadView>
        {list.load.status === 'loading' && <p class="sub dz-where">{t.designs.loadingWhere(name)}</p>}
      </main>
    )
  }
  // Until one is picked, the newest version that reads.
  const row = view.versions.find(v => v.folder === chosen) ?? view.versions.find(v => v.problem === null) ?? view.versions[0] ?? null
  const rail = isNarrow ? view.versions.length > 0 && <VersionMenu view={view} current={row?.folder ?? null} onPick={setChosen} /> : <VersionRail view={view} current={row?.folder ?? null} onPick={setChosen} />

  if (row === null) {
    // No versions yet: no history to show, so the slot takes the full width.
    return (
      <main class="page dz-page">
        {header}
        {filed !== null ? <FiledNote filed={filed} onQuest={onQuest} /> : (
          <Empty isSlot title={t.designs.emptyTitle(name)} line={<ActionLine parts={t.designs.emptyLine} />} hint={t.designs.emptyHint}>
            {fileButton}
          </Empty>
        )}
        {sheet !== null && (
          <NextVersionSheet
            realm={name}
            first={sheet}
            taken={[]}
            comments={[]}
            names={{}}
            uncommitted={0}
            onFile={async form => ({ filed: await ask(engine, () => engine.fileQuest(realm, questOfNext(form))), marked: null })}
            onMarkAgain={async () => ({ ok: true, data: null })}
            onDone={form => {
              setSheet(null)
              setFiled({ form, count: 0 })
            }}
            onClose={() => setSheet(null)}
          />
        )}
      </main>
    )
  }

  return (
    <main class={`page dz-page${isNarrow ? ' narrow' : ''}`}>
      {header}
      {list.note !== null && (
        <p class="note panel" role="status">
          {list.note}
        </p>
      )}
      {row.problem !== null ? (
        <BrokenVersion engine={engine} realm={realm} row={row} others={view.versions.length - 1} rail={rail} onChanged={list.refresh} />
      ) : (
        <VersionScope key={`${realm}/${row.folder}`} engine={engine} realm={realm} name={name} row={row} view={view} rail={rail} filed={filed} onFiled={setFiled} onChanged={list.refresh} onQuest={onQuest} onSay={onSay} />
      )}
    </main>
  )
}
