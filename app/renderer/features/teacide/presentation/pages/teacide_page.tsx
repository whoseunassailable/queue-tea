import { useEffect, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import { useKept } from '../../../../core/api/use_kept'
import { noteFileUrl } from '../../../../../shared/note_attachments'
import type { Audit, AuditMode, AuditSetup, Evidence, FindingDecision, Perspective } from '../../../../../shared/teacide'
import { AUDIT_MODES, PERSPECTIVES } from '../../../../../shared/teacide'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import { isCommand } from '../../../../core/domain/command_key'
import { keyLabel } from '../../../../core/domain/key_label'
import { Dialog } from '../../../../core/widgets/dialog'
import { Field } from '../../../../core/widgets/field'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { PageHeader } from '../../../../core/widgets/page_header'
import { Empty, Failed, Loading, Spinner } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { t } from '../../../../l10n/en'
import { bytesOf, pastedName, shotError } from '../../domain/screenshots'
import { approvedCount, areaError, decisionOfKey, evidenceError, orderedOf, steppedOf, toggled } from '../../domain/teacide_form'
import { useTeacide } from '../state_management/teacide_store'
import type { Sent } from '../state_management/teacide_store'
import { AuditHistory } from '../widgets/audit_history'
import { OutcomeStage, ReadyStage, RunningStage } from '../widgets/audit_stage'
import { EvidenceTray } from '../widgets/evidence_tray'
import { FindingDetail } from '../widgets/finding_detail'
import { FindingList } from '../widgets/finding_list'

export type TeacideRealm = { key: string; name: string }

// The page's header: back Home, Tea-cide's name, and its role and state as
// tags. Its portrait stays in the stage.
const Header = ({ realm, isRunning }: { realm: TeacideRealm | null; isRunning: boolean }) => {
  const mood = isRunning ? 'working' : 'idle'

  return (
    <PageHeader
      back={{ href: hrefOf(ROUTES.home), label: t.nav.home }}
      title={t.teacide.title}
      meta={
        <>
          <span class="m-class">{t.guild.roles['tea-cide']}</span> <span class={`m-state ${mood}`}>{t.guild.states[mood]}</span>
        </>
      }
      lede={t.teacide.line(realm?.name ?? null)}
    />
  )
}

type Props = { engine: EngineApi; realm: TeacideRealm | null; unreadable?: { name: string; open: () => void } | null; onSent: (realm: string, sent: Sent) => void }

// Tea-cide's workspace: screenshots in, an audit run with read-only tools, and
// findings out for Rohan to approve, reject, defer, dismiss or look at again.
export const TeacidePage = ({ engine, realm, unreadable = null, onSent }: Props) =>
  realm === null ? (
    <main class="page tc-page">
      <Header realm={null} isRunning={false} />
      {unreadable === null ? (
        <Empty isSlot title={t.empty.pickTitle} line={t.teacide.pickRealm} />
      ) : (
        <Empty isSlot title={t.teacide.title} line={t.teacide.unreadable(unreadable.name)}>
          <button type="button" class="btn" onClick={unreadable.open}>
            {t.academy.openRealm(unreadable.name)}
          </button>
        </Empty>
      )}
    </main>
  ) : (
    <Workspace key={realm.key} engine={engine} realm={realm} onSent={sent => onSent(realm.key, sent)} />
  )

type Pane = 'setup' | 'findings' | 'history'

// Typing in a field, or a dialog open, keeps the letter keys for typing.
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

const Workspace = ({ engine, realm, onSent }: { engine: EngineApi; realm: TeacideRealm; onSent: (sent: Sent) => void }) => {
  const onMac = useOnMac()
  const flows = useTeacide(engine, realm.key)
  const { read, view, progress, isRunning } = flows
  const [unpicked, setUnpicked] = useKept<ReadonlySet<string>>(engine, `tea-cide left out ${realm.key}`, new Set())
  const [mode, setMode] = useKept<AuditMode>(engine, `tea-cide mode ${realm.key}`, 'quick')
  const [area, setArea] = useKept(engine, `tea-cide area ${realm.key}`, '')
  const [perspectives, setPerspectives] = useKept<Perspective[]>(engine, `tea-cide views ${realm.key}`, [])
  const [isTouched, setTouched] = useState(false)
  const [adding, setAdding] = useState<string | null>(null)
  const [trayProblem, setTrayProblem] = useState<string | null>(null)
  const [runProblem, setRunProblem] = useState<string | null>(null)
  const [isStopping, setStopping] = useState(false)
  const [leftTab, setLeftTab] = useState<'setup' | 'history'>('setup')
  const [pane, setPane] = useState<Pane>('setup')
  const [isDetailOpen, setDetailOpen] = useState(false)
  const [auditId, setAuditId] = useState<string | null>(null)
  const [findingId, setFindingId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [decideProblem, setDecideProblem] = useState<{ id: string; message: string } | null>(null)
  const [zoomed, setZoomed] = useState<Evidence | null>(null)
  const [isSending, setSending] = useState(false)
  const [sendProblem, setSendProblem] = useState<string | null>(null)

  const tray = view?.tray ?? []
  const picked = tray.filter(e => !unpicked.has(e.id))
  const evidenceProblem = isTouched ? evidenceError(picked.length) : undefined
  const audits = view?.audits ?? []
  const shown: Audit | null = audits.find(a => a.id === auditId) ?? audits[0] ?? null
  const ordered = shown === null ? [] : orderedOf(shown.findings)
  const finding = ordered.find(f => f.id === findingId) ?? ordered[0] ?? null
  const hasFindings = !isRunning && shown !== null && shown.outcome === 'done' && ordered.length > 0

  const addFiles = async (files: readonly File[], source: 'file' | 'paste') => {
    setTrayProblem(null)
    for (const file of files) {
      const wrong = shotError(file)
      if (wrong !== undefined) {
        setTrayProblem(wrong)

        return
      }
    }
    for (const file of files) {
      const name = source === 'paste' ? pastedName(file.type) : file.name
      setAdding(name)
      try {
        const failed = await flows.add({ name, type: file.type, bytes: await bytesOf(file) }, source === 'paste' ? t.teacide.pasted : file.name, source)
        if (failed !== null) {
          setTrayProblem(failed)
          break
        }
      } catch (err) {
        engine.log('error', `reading a screenshot for Tea-cide failed: ${String(err)}`)
        setTrayProblem(t.files.attachFailed)
        break
      } finally {
        setAdding(null)
      }
    }
  }

  const startAudit = async (setup: AuditSetup) => {
    setRunProblem(null)
    setPane('findings')
    const failed = await flows.run(setup)
    setStopping(false)
    if (failed !== null) {
      setRunProblem(failed)
      setPane('setup')
    } else {
      setTouched(false)
      setAuditId(null)
      setFindingId(null)
    }
  }

  const submit = (event?: Event) => {
    event?.preventDefault()
    setTouched(true)
    if (isRunning || evidenceError(picked.length) !== undefined || areaError(area) !== undefined) return
    void startAudit({ mode, area: area.trim(), perspectives, evidence: picked.map(e => e.id) })
  }

  const stop = async () => {
    setStopping(true)
    const failed = await flows.stop()
    if (failed !== null) {
      setStopping(false)
      setRunProblem(failed)
    }
  }

  const decide = async (id: string, decision: FindingDecision) => {
    setBusy(id)
    setDecideProblem(null)
    const failed = await flows.decide(id, decision)
    setBusy(null)
    if (failed !== null) setDecideProblem({ id, message: failed })
  }

  const send = async () => {
    setSending(true)
    setSendProblem(null)
    const answer = await flows.send()
    setSending(false)
    if (answer.ok) onSent(answer.sent)
    else setSendProblem(answer.message)
  }

  // A pasted picture goes to the tray; pasted text stays where it was pasted.
  useEffect(() => {
    const pasted = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.items ?? [])].filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter((file): file is File => file !== null)
      if (files.length === 0 || isRunning) return
      event.preventDefault()
      void addFiles(files, 'paste')
    }
    window.addEventListener('paste', pasted)

    return () => window.removeEventListener('paste', pasted)
  })

  // ⌘↩ starts the audit; ↑ and ↓ walk the findings; A, R, D, X and I decide, U undoes.
  useWindowKeys(event => {
    if (event.defaultPrevented || document.querySelector('[role="dialog"]') !== null) return
    if (isCommand(event) && event.key === 'Enter') {
      event.preventDefault()
      submit()

      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || !hasFindings) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setFindingId(steppedOf(ordered, finding?.id ?? null, event.key === 'ArrowDown' ? 1 : -1))

      return
    }
    const decision = finding === null || busy !== null ? null : decisionOfKey(finding, event.key)
    if (decision === null || finding === null) return
    event.preventDefault()
    void decide(finding.id, decision)
  })

  if (read.load.status !== 'ready') {
    return (
      <main class="page tc-page">
        <Header realm={realm} isRunning={false} />
        {read.load.status === 'loading' ? <Loading line={t.teacide.loading} /> : <Failed message={read.load.message} onRetry={read.retry} />}
      </main>
    )
  }
  const data = read.load.data
  const approved = approvedCount(data.audits)
  const showLeft = (tab: 'setup' | 'history') => {
    setLeftTab(tab)
    setPane(tab)
  }

  const setupForm = (
    <form class="tc-setup" aria-label={t.teacide.setupTab} onSubmit={submit} noValidate>
      <div class="tc-fields" data-scroll="setup">
      <fieldset class="tc-field" disabled={isRunning}>
        <legend class="tc-label">{t.teacide.mode}</legend>
        <div class="seg" role="group" aria-label={t.teacide.mode}>
          {AUDIT_MODES.map(one => (
            <button key={one} type="button" class={one === mode ? 'on' : undefined} aria-pressed={one === mode} onClick={() => setMode(one)}>
              {t.teacide.modes[one]}
            </button>
          ))}
        </div>
        <p class="card-note">{t.teacide.modeLines[mode]}</p>
      </fieldset>
      <Field label={t.teacide.area} value={area} error={areaError(area)} isLong onInput={setArea} />
      <EvidenceTray
        realm={realm.key}
        tray={tray}
        picked={new Set(picked.map(e => e.id))}
        busy={adding}
        problem={trayProblem}
        error={evidenceProblem}
        isLocked={isRunning}
        onPick={id => setUnpicked(was => (was.has(id) ? new Set([...was].filter(one => one !== id)) : new Set([...was, id])))}
        onFiles={files => void addFiles(files, 'file')}
        onRemove={shot => void flows.remove(shot.id).then(setTrayProblem)}
        onZoom={setZoomed}
      />
      <fieldset class="tc-field" disabled={isRunning}>
        <legend class="tc-label">
          <span>{t.teacide.perspectives}</span>
          <span class="card-note">{t.teacide.pickHint}</span>
        </legend>
        <div class="tc-pills">
          {PERSPECTIVES.map(p => (
            <button key={p} type="button" class={perspectives.includes(p) ? 'tc-pill on' : 'tc-pill'} aria-pressed={perspectives.includes(p)} onClick={() => setPerspectives(was => toggled(was, p))}>
              {perspectives.includes(p) && <span aria-hidden="true">✓ </span>}
              {t.teacide.perspectiveNames[p]}
            </button>
          ))}
        </div>
        {perspectives.length === 0 && <p class="card-note">{t.teacide.perspectivesHint}</p>}
      </fieldset>
      {isRunning && <p class="card-note">{t.teacide.locked}</p>}
      {runProblem !== null && (
        <p class="field-error" role="alert">
          {runProblem}
        </p>
      )}
      </div>
      <footer class="tc-foot">
        {isRunning ? (
          <>
            <button type="button" class="btn" disabled={isStopping} onClick={() => void stop()}>
              {isStopping ? t.teacide.stopping : t.teacide.stop}
            </button>
            <span class="card-note">
              <Spinner /> {t.teacide.auditing}
            </span>
          </>
        ) : (
          <>
            {/* Once there are findings to decide, starting again steps back. */}
            <button type="submit" class={hasFindings ? 'btn' : 'btn primary'}>
              {t.teacide.run(mode)}
            </button>
            <kbd class="card-note">{keyLabel(t.teacide.runKeys, onMac)}</kbd>
          </>
        )}
      </footer>
    </form>
  )

  const middle = isRunning ? (
    <RunningStage shots={picked.length} progress={progress} />
  ) : shown === null ? (
    <ReadyStage mode={mode} shots={picked.map(e => e.label)} eyes={perspectives.map(p => t.teacide.perspectiveNames[p])} area={area} realm={realm.name} />
  ) : hasFindings ? (
    <FindingList
      audit={shown}
      findings={ordered}
      shownId={finding?.id ?? null}
      approved={approved}
      isSending={isSending}
      sendProblem={sendProblem}
      onShow={id => {
        setFindingId(id)
        setDetailOpen(true)
      }}
      onSend={() => void send()}
    />
  ) : (
    <OutcomeStage audit={shown} isRunning={isRunning} onRetry={() => void startAudit({ mode: shown.mode, area: shown.area, perspectives: shown.perspectives, evidence: shown.evidence.map(e => e.id) })} />
  )

  return (
    <main class="page tc-page">
      <Header realm={realm} isRunning={isRunning} />
      {data.setAside !== null && (
        <p class="note panel" role="status">
          {data.setAside}
        </p>
      )}
      {read.note !== null && (
        <p class="note panel" role="alert">
          {read.note}
        </p>
      )}
      <div class="seg tc-panes" role="group" aria-label={t.teacide.panesLabel}>
        {(['setup', 'findings', 'history'] as const).map(one => (
          <button
            key={one}
            type="button"
            class={pane === one ? 'on' : undefined}
            aria-pressed={pane === one}
            onClick={() => (one === 'findings' ? setPane('findings') : showLeft(one))}
          >
            {one === 'setup' ? t.teacide.panes.setup : one === 'findings' ? t.teacide.panes.findings(ordered.length) : t.teacide.panes.history(audits.length)}
          </button>
        ))}
      </div>
      <div class={`tc-grid pane-${pane}${hasFindings ? ' has-detail' : ''}${isDetailOpen ? ' detail-open' : ''}`}>
        <aside class="tc-left panel">
          <div class="seg tc-tabs" role="group" aria-label={t.teacide.tabsLabel}>
            <button type="button" class={leftTab === 'setup' ? 'on' : undefined} aria-pressed={leftTab === 'setup'} onClick={() => showLeft('setup')}>
              {t.teacide.setupTab}
            </button>
            <button type="button" class={leftTab === 'history' ? 'on' : undefined} aria-pressed={leftTab === 'history'} onClick={() => showLeft('history')}>
              {t.teacide.historyTab(audits.length)}
            </button>
          </div>
          {leftTab === 'setup' ? (
            setupForm
          ) : (
            <AuditHistory
              audits={audits}
              shownId={isRunning ? null : (shown?.id ?? null)}
              onShow={id => {
                setAuditId(id)
                setFindingId(null)
                setDetailOpen(false)
                setPane('findings')
              }}
            />
          )}
        </aside>
        <div class="tc-mid">{middle}</div>
        {hasFindings && (
          <div class="tc-right">
            {finding === null ? (
              <p class="card-note">{t.teacide.pickFinding}</p>
            ) : (
              <FindingDetail
                key={finding.id}
                realm={realm.key}
                audit={shown}
                finding={finding}
                filed={data.filed[finding.id] ?? []}
                position={`${ordered.indexOf(finding) + 1} of ${ordered.length}`}
                isBusy={busy === finding.id}
                problem={decideProblem?.id === finding.id ? decideProblem.message : null}
                onDecide={decision => void decide(finding.id, decision)}
                onZoom={setZoomed}
                onBack={() => setDetailOpen(false)}
              />
            )}
          </div>
        )}
      </div>
      {zoomed !== null && (
        <Dialog title={zoomed.label} isSheet onCancel={() => setZoomed(null)} onSubmit={() => setZoomed(null)}>
          <img class="tc-zoom" src={noteFileUrl(realm.key, zoomed.path)} alt={t.teacide.shotAlt(zoomed.label)} />
          <div class="sheet-actions">
            <button type="submit" class="btn">
              {t.teacide.closeShot}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
