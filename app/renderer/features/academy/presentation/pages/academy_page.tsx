import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import type { AcademyRun, LessonFields } from '../../../../../shared/academy'
import type { EngineApi } from '../../../../../shared/engine_api'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import { isCommand } from '../../../../core/domain/command_key'
import { keyLabel } from '../../../../core/domain/key_label'
import { PageHeader } from '../../../../core/widgets/page_header'
import { Empty, Failed, Loading } from '../../../../core/widgets/states'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { useWindowWidth } from '../../../../core/widgets/window_width'
import { t } from '../../../../l10n/en'
import { chipOf, shortHash, steppedId } from '../../domain/academy_text'
import { useAcademy } from '../state_management/academy_store'
import type { Did } from '../state_management/academy_store'
import { useLearning } from '../state_management/learning_store'
import { AcademyList } from '../widgets/academy_list'
import type { Tab } from '../widgets/academy_list'
import { Act } from '../widgets/act'
import { ComparisonPane, NextAction } from '../widgets/comparison_pane'
import { Confirm, WhyDialog } from '../widgets/confirm'
import { EvidencePane } from '../widgets/evidence_pane'
import { ImportSheet } from '../widgets/import_sheet'
import type { ImportChoice } from '../widgets/import_sheet'
import { LearningPanel } from '../widgets/learning_panel'
import { LessonPane } from '../widgets/lesson_pane'
import { Standings } from '../widgets/standings'
import { Strip } from '../widgets/strip'
import '../academy.css'

export type AcademyRealm = { key: string; name: string }

// One pane at a time at this width and below, as in academy.css.
const ONE_PANE_AT = 1100

const Header = ({ realm, isRunning, isOff = false }: { realm: AcademyRealm | null; isRunning: boolean; isOff?: boolean }) => {
  const mood = isRunning ? 'working' : 'idle'

  return (
    <PageHeader
      back={{ href: hrefOf(ROUTES.home), label: t.nav.home }}
      title={t.academy.pageTitle}
      meta={
        <>
          <span class="m-class">{t.academy.role}</span> <span class={`m-state ${mood}`}>{isOff && !isRunning ? t.academy.off : t.guild.states[mood]}</span>
        </>
      }
      lede={isOff ? t.academy.lineOff : t.academy.line(realm?.name ?? null)}
    />
  )
}

type Props = { engine: EngineApi; realm: AcademyRealm | null; unreadable: { name: string; open: () => void } | null }

// Tea-ch's workspace: evidence from finished quests, the lesson drawn from it,
// and the comparison that shows whether the lesson helped.
export const AcademyPage = ({ engine, realm, unreadable }: Props) => {
  // A realm switch starts the screen over, with the focus on its title.
  const first = useRef(realm?.key)
  useLayoutEffect(() => {
    const before = first.current
    first.current = realm?.key ?? before
    // The first realm to arrive is the page opening, not a switch.
    if (before === undefined || realm === null || before === realm.key) return
    const title = document.querySelector<HTMLElement>('.ac-page h1')
    title?.setAttribute('tabindex', '-1')
    title?.focus()
  }, [realm?.key])
  if (realm !== null) return <Workspace key={realm.key} engine={engine} realm={realm} isFirst={first.current === undefined || first.current === realm.key} />

  return (
    <main class="page ac-page">
      <Header realm={null} isRunning={false} />
      {unreadable === null ? (
        <Empty isSlot title={t.empty.pickTitle} line={t.academy.pickRealm} />
      ) : (
        <Empty isSlot title={t.academy.title} line={t.academy.unreadable(unreadable.name)}>
          <button type="button" class="btn" onClick={unreadable.open}>
            {t.academy.openRealm(unreadable.name)}
          </button>
        </Empty>
      )}
    </main>
  )
}

type Asking = { kind: 'import'; quest?: string } | { kind: 'why' } | { kind: 'reject' } | { kind: 'approve'; run: string } | { kind: 'rollBack' } | { kind: 'remove' }

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
// A lesson's id changes with each revision; this is what stays.
const nameOf = (id: string) => id.replace(/-r\d+$/, '')

const Workspace = ({ engine, realm, isFirst }: { engine: EngineApi; realm: AcademyRealm; isFirst: boolean }) => {
  const flows = useAcademy(engine, realm.key)
  const { read, view, live, model, pending, act } = flows
  const learning = useLearning(engine, realm.key)
  // Known to be off: until it's read, and when it can't be, the page doesn't say.
  const isOff = learning.load.status === 'ready' && !learning.load.data.isOn
  const isDamaged = learning.load.status === 'ready' && learning.load.data.isDamaged
  const isNarrow = useWindowWidth() <= ONE_PANE_AT
  const [tab, setTab] = useState<Tab>('evidence')
  const [pick, setPick] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [asking, setAsking] = useState<Asking | null>(null)
  const [askProblem, setAskProblem] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // What just happened, on the pane's status line; at counts repeats, so the same words are read out twice.
  const [said, setSaid] = useState<{ text: string; at: number; isFocused: boolean } | null>(null)
  const [reason, setReason] = useState({ text: '', at: 0 })
  const saidCount = useRef(0)
  const statusLine = useRef<HTMLParagraphElement>(null)
  const stopRef = useRef<HTMLButtonElement>(null)
  const runRef = useRef<HTMLButtonElement>(null)
  const listBox = useRef<HTMLDivElement>(null)

  const evidence = view?.evidence ?? []
  const lessons = view?.lessons ?? []
  const row = tab === 'evidence' ? (evidence.find(e => e.id === pick) ?? null) : null
  const lesson = tab === 'lessons' && pick !== null ? (lessons.find(l => l.id === pick) ?? lessons.find(l => nameOf(l.id) === nameOf(pick)) ?? null) : null
  const ids = tab === 'evidence' ? evidence.map(e => e.id) : lessons.map(l => l.id)
  const pickedId = row?.id ?? lesson?.id ?? null
  const isEditing = lesson !== null && lesson.status === 'draft' && editing === nameOf(lesson.id)
  const liveHere = lesson !== null && live !== null && live.run === lesson.runs[0]?.id ? live : null

  const say = (text: string, isFocused = true) => setSaid({ text, at: (saidCount.current += 1), isFocused })
  const tell = (text: string) => setReason(was => ({ text, at: was.at + 1 }))
  const focusRow = (id: string | null) => [...(listBox.current?.querySelectorAll<HTMLElement>('[data-row]') ?? [])].find(one => one.dataset.row === id)?.focus()

  const open = (to: Tab, id: string | null) => {
    setTab(to)
    setPick(id)
    setEditing(null)
    setProblem(null)
    setSaid(null)
  }

  // Runs one change. What it says lands on the status line, or its refusal on the page or in the open dialog.
  const did = async <T,>(work: Promise<Did<T>>, isAsked: boolean): Promise<{ result: T } | null> => {
    setProblem(null)
    setAskProblem(null)
    const answer = await work
    if (answer.ok) {
      if (isAsked) setAsking(null)

      return answer
    }
    if (isAsked) setAskProblem(answer.message)
    else setProblem(answer.message)

    return null
  }

  const addPractice = async () => {
    const done = await did(act('practice', () => engine.addAcademyPractice(realm.key)), false)
    if (done === null) return
    open('evidence', done.result)
    say(t.academy.imported)
  }
  const importEvidence = async (choice: ImportChoice) => {
    const done = await did(act('import', () => (choice.kind === 'practice' ? engine.addAcademyPractice(realm.key) : engine.importAcademyQuest(realm.key, choice.id, choice.leaveOut))), true)
    if (done === null) return
    open('evidence', done.result)
    say(t.academy.imported)
  }
  // The switch at the foot of the page, from the empty text; there the words land on the page's own lines.
  const turnOn = async () => {
    setProblem(null)
    const answer = await learning.set('on')
    if (answer === null) return
    if (answer.ok) say(t.academy.learning.nowOn(realm.name))
    else setProblem(answer.message)
  }
  const draftFrom = async (work: Promise<Did<string>>) => {
    const done = await did(work, false)
    if (done === null) return
    open('lessons', done.result)
    // Its first field takes the focus.
    setEditing(nameOf(done.result))
    say(t.academy.drafted, false)
  }
  const save = async (fields: LessonFields, version: string): Promise<boolean> => {
    if (lesson === null) return false
    const done = await did(act('save', () => engine.saveAcademyLesson(realm.key, lesson.id, version, fields)), false)
    if (done === null) return false
    open('lessons', done.result)
    say(t.academy.saved)

    return true
  }
  const review = async () => {
    if (lesson === null) return
    const done = await did(act('review', () => engine.reviewAcademyLesson(realm.key, lesson.id, lesson.version)), false)
    if (done !== null) say(t.academy.reviewedNow)
  }
  const reject = async () => {
    if (lesson === null) return
    const done = await did(act('reject', () => engine.rejectAcademyLesson(realm.key, lesson.id, lesson.version)), true)
    if (done !== null) say(t.academy.rejected)
  }
  const run = async (why: string | null) => {
    if (lesson === null) return
    setSaid(null)
    await did(act('run', () => engine.runAcademyComparison(realm.key, lesson.id, lesson.version, why)), why !== null)
  }
  const askRun = () => (lesson?.runs.length === 0 ? void run(null) : setAsking({ kind: 'why' }))
  const stop = async () => {
    if (live === null || live.phase === 'stopping') return
    const failed = await flows.stop(live.run)
    if (failed !== null) setProblem(failed)
  }
  const cleanUp = async () => {
    const done = await did(act('cleanup', () => engine.checkAcademyCleanup(realm.key)), false)
    if (done !== null) say(t.academy.cleaned)
  }
  const approving = asking?.kind === 'approve' ? lessons.flatMap(l => l.runs.map(r => ({ lesson: l, run: r }))).find(one => one.run.id === asking.run) : undefined
  const approve = async () => {
    if (approving === undefined) return
    const { run: chosen } = approving
    // It can have stopped being approvable while the question was up.
    if (chosen.approve.blocked !== null || chosen.seen === null) {
      setAskProblem(chosen.approve.blocked ?? t.academy.gone)

      return
    }
    const { seen } = chosen
    const done = await did(act('approve', () => engine.approveAcademyRun(realm.key, chosen.id, seen)), true)
    if (done !== null) say(t.academy.approved)
  }
  const rollBack = async () => {
    const head = view?.inUse.head ?? null
    if (head === null) return
    const done = await did(act('rollBack', () => engine.rollBackAcademy(realm.key, head)), true)
    if (done !== null) say(t.academy.rolledBack)
  }
  // The next row takes the focus, or the way to a first one when none is left.
  const remove = async () => {
    if (row === null) return
    const at = ids.indexOf(row.id)
    const after = ids[at + 1] ?? ids[at - 1] ?? null
    const done = await did(act('remove', () => engine.deleteAcademyEvidence(realm.key, row.id)), true)
    if (done === null) return
    open('evidence', isNarrow ? null : after)
    say(t.academy.removed, false)
    setTimeout(() => (after === null ? document.querySelector<HTMLElement>('.ac-page .ac-actions .btn')?.focus() : focusRow(after)), 0)
  }
  const exportAll = async () => {
    setProblem(null)
    const answer = await flows.exportAll()
    if (!answer.ok) setProblem(answer.message)
    else if (answer.data !== null) say(t.academy.exported(answer.data.file, answer.data.records))
  }
  // Main asks for the file, so a cancel comes back as no result.
  const importResults = async () => {
    const done = await did(act('results', () => engine.importAcademyResults(realm.key)), false)
    if (done === null || done.result === null) return
    const { file, lesson: about, added, already } = done.result
    open('lessons', about)
    say(added === 0 ? t.academy.resultsAlready(file, already) : t.academy.resultsImported(file, added))
  }
  const ask = (next: Asking) => {
    setAskProblem(null)
    setAsking(next)
  }

  // The first row, or the way to a first one, takes the focus once the list is there.
  const isReady = view !== null
  useEffect(() => {
    if (!isReady || !isFirst) return
    const start = listBox.current?.querySelector<HTMLElement>('[data-row]') ?? document.querySelector<HTMLElement>('.ac-page .ac-empty .btn')
    const now = document.activeElement
    // Coming from another page, the focus waits on the title until then.
    if (now === null || now === document.body || now.matches('.ac-page h1')) start?.focus()
  }, [isReady])

  // Status words that replace the button that was pressed take its focus.
  useEffect(() => {
    if (said?.isFocused === true) statusLine.current?.focus()
  }, [said?.at])

  // Run hands the focus to Stop, and Stop to what the run came to.
  const wasLive = useRef<string | null>(null)
  const liveRun = liveHere?.run ?? null
  useEffect(() => {
    const before = wasLive.current
    wasLive.current = liveRun
    if (before === liveRun) return
    const isLost = [null, document.body, statusLine.current].includes(document.activeElement as HTMLElement | null)
    if (liveRun !== null) {
      if (isLost) stopRef.current?.focus()

      return
    }
    const ended = lesson?.runs.find(r => r.id === before)
    if (ended !== undefined) say(t.academy.endedHere(chipOf(ended, false).word), isLost)
  }, [liveRun])

  // Opened on a narrow window, the pane takes the list's place, so its title takes the focus.
  useEffect(() => {
    if (isNarrow && pickedId !== null && said?.isFocused !== true && !isEditing) document.getElementById('ac-title')?.focus()
  }, [pickedId])

  const back = () => {
    const was = pickedId
    open(tab, null)
    setTimeout(() => focusRow(was), 0)
  }

  useWindowKeys(event => {
    if (event.defaultPrevented) return
    if (isCommand(event) && event.key === '.' && live !== null) {
      event.preventDefault()
      void stop()

      return
    }
    if (isCommand(event) && event.key === 'Enter' && lesson !== null) {
      event.preventDefault()
      if (liveHere !== null || pending !== null) return
      const blocked = isEditing ? t.academy.saveFirst : lesson.can.run.blocked
      if (blocked === null) {
        askRun()

        return
      }
      if (!isTyping(event.target)) runRef.current?.focus()
      tell(blocked)

      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
    if (event.key === 'Escape' && isNarrow && pickedId !== null) {
      event.preventDefault()
      back()

      return
    }
    const isOnText = event.target instanceof HTMLElement && event.target.closest('.ac-text') !== null
    if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || isOnText || (isNarrow && pickedId !== null)) return
    const focused = document.activeElement?.getAttribute('data-row') ?? null
    const next = steppedId(ids, focused ?? pickedId, event.key === 'ArrowDown' ? 1 : -1)
    if (next === null) return
    event.preventDefault()
    // Wide, the panes follow; narrow, Return opens the row.
    if (!isNarrow && next !== pickedId) open(tab, next)
    focusRow(next)
  })

  const strip = (
    <Strip
      view={view}
      live={live}
      model={model}
      isNarrow={isNarrow}
      isBusy={pending !== null}
      onRollBack={() => ask({ kind: 'rollBack' })}
      onCheckModel={() => void flows.checkModel()}
      onCleanUp={() => void cleanUp()}
      onStop={() => void stop()}
      onExport={() => void exportAll()}
      onImportResults={() => void importResults()}
    />
  )
  if (read.load.status !== 'ready') {
    return (
      <main class="page ac-page">
        <Header realm={realm} isRunning={live !== null} isOff={isOff} />
        {strip}
        {read.load.status === 'loading' ? <Loading line={t.academy.loading(realm.name)} /> : <Failed title={t.academy.failed(realm.name)} message={read.load.message} onRetry={read.retry} />}
      </main>
    )
  }
  const data = read.load.data
  const isEmpty = data.evidence.length === 0 && data.lessons.length === 0
  const addButtons = (
    <>
      <Act label={t.academy.importOpen} blocked={data.importing.blocked} isPrimary={isEmpty && !isOff} onPress={() => ask({ kind: 'import' })} onBlocked={tell} />
      {!data.hasPractice && <Act label={t.academy.addPractice} blocked={data.importing.blocked} isBusy={pending === 'practice'} busyLabel={t.academy.importing} onPress={() => void addPractice()} onBlocked={tell} />}
    </>
  )

  // The picked item's next step: in its pane, or in the narrow window's foot.
  const nextOfRow =
    row === null ? null : <Act label={t.academy.draft} blocked={row.draft.blocked} isPrimary isBusy={pending === 'draft'} busyLabel={t.academy.drafting} onPress={() => void draftFrom(act('draft', () => engine.draftAcademyLesson(realm.key, row.id)))} onBlocked={tell} />
  const reviewAct =
    lesson?.status !== 'draft' ? null : (
      <Act label={t.academy.review} blocked={isEditing ? t.academy.saveFirst : lesson.can.review.blocked} isPrimary isBusy={pending === 'review'} busyLabel={t.academy.saving} onPress={() => void review()} onBlocked={tell} />
    )
  const canRunEver = lesson !== null && !['in-use', 'rejected', 'superseded'].includes(lesson.status)
  const nextOfRun =
    lesson === null || (!canRunEver && liveHere === null) ? null : (
      <NextAction
        lesson={lesson}
        live={live}
        pending={pending}
        keys={{ run: keyLabel(t.academy.runKeys, engine.onMac), stop: keyLabel(t.academy.stopKeys, engine.onMac) }}
        stopRef={stopRef}
        runRef={runRef}
        onRun={askRun}
        onStop={() => void stop()}
        onBlocked={tell}
      />
    )
  const foot = !isNarrow ? null : (nextOfRow ?? reviewAct ?? nextOfRun)

  const isOpen = row !== null || lesson !== null
  const isGone = pick !== null && !isOpen
  const list = (
    <div class="ac-left panel" ref={listBox}>
      <div class="seg ac-tabs" role="group" aria-label={t.academy.tabsLabel}>
        {(['evidence', 'lessons'] as const).map(one => (
          <button key={one} type="button" class={tab === one ? 'on' : undefined} aria-pressed={tab === one} onClick={() => open(one, null)}>
            {t.academy.tabs[one](one === 'evidence' ? data.evidence.length : data.lessons.length)}
          </button>
        ))}
      </div>
      {tab === 'lessons' && data.lessons.length === 0 ? (
        <p class="card-note">{t.academy.noLessons}</p>
      ) : (
        <AcademyList tab={tab} evidence={data.evidence} lessons={data.lessons} live={live} pickedId={pickedId} onPick={id => open(tab, id)} />
      )}
      {tab === 'evidence' && <div class="ac-actions ac-add">{addButtons}</div>}
    </div>
  )
  const panes = (
    <>
      <div class="ac-mid" role="group" aria-label={t.academy.pickedLabel}>
        {row !== null && <EvidencePane key={row.id} engine={engine} realm={realm.key} row={row} lessons={data.lessons} next={isNarrow ? null : nextOfRow} onRemove={() => ask({ kind: 'remove' })} onBlocked={tell} onOpenLesson={id => open('lessons', id)} />}
        {lesson !== null && (
          <LessonPane
            key={nameOf(lesson.id)}
            lesson={lesson}
            evidence={data.evidence}
            realm={realm.name}
            pending={pending}
            isEditing={isEditing}
            next={isNarrow ? null : reviewAct}
            onEdit={() => {
              setSaid(null)
              setEditing(nameOf(lesson.id))
            }}
            onSave={save}
            onCancel={() => {
              setEditing(null)
              setProblem(null)
              say(t.academy.unchanged)
            }}
            onReject={() => ask({ kind: 'reject' })}
            onRedraft={() => void draftFrom(act('redraft', () => engine.redraftAcademyLesson(realm.key, lesson.id, lesson.version)))}
            onBlocked={tell}
            onOpenEvidence={id => open('evidence', id)}
          />
        )}
        {!isOpen && (
          <div class="ac-pane panel">
            <p class="card-note">{isGone ? t.academy.gone : tab === 'evidence' ? t.academy.pickEvidence : t.academy.pickLesson}</p>
          </div>
        )}
      </div>
      {lesson !== null && <ComparisonPane lesson={lesson} live={live} pending={pending} next={isNarrow && reviewAct === null ? null : nextOfRun} onApprove={(chosen: AcademyRun) => ask({ kind: 'approve', run: chosen.id })} onBlocked={tell} />}
    </>
  )
  const { inUse } = data
  const profileNow = inUse.status === 'original' ? t.academy.originalProfile(shortHash(approving?.run.baseline ?? null)) : t.academy.lessonProfile(inUse.lesson, shortHash(inUse.profile))
  const closeAsk = () => setAsking(null)

  return (
    <main class="page ac-page">
      <Header realm={realm} isRunning={live !== null} isOff={isOff} />
      {strip}
      {read.note !== null && (
        <p class="note panel" role="alert">
          {read.note}
        </p>
      )}
      {problem !== null && problem !== '' && (
        <p class="note panel ac-problem" role="alert">
          <span aria-hidden="true">⚠ </span>
          {problem}
        </p>
      )}
      {/* Focus lands here when the button that was pressed is gone. */}
      <p ref={statusLine} class={said === null ? 'sr' : 'note panel ac-said'} role="status" tabIndex={-1}>
        {said?.text}
      </p>
      <p class="sr" aria-live="assertive">
        {reason.text}
        {reason.at % 2 === 1 && '\u00a0'}
      </p>
      {isEmpty ? (
        <Empty isSlot title={isOff ? t.academy.emptyOffTitle(realm.name) : t.academy.emptyTitle} line={isDamaged ? t.academy.learning.damaged : isOff ? t.academy.emptyOffLine : t.academy.emptyLine}>
          <div class="ac-actions ac-empty">
            {isOff && <Act label={t.academy.learning.turnOn(realm.name)} blocked={null} isPrimary isBusy={learning.isBusy} onPress={() => void turnOn()} onBlocked={tell} />}
            {addButtons}
          </div>
        </Empty>
      ) : isNarrow ? (
        isOpen || isGone ? (
          <div class="ac-one">
            <button type="button" class="chip-btn ac-back" onClick={back}>
              <span aria-hidden="true">‹ </span>
              {t.academy.allOf[tab]}
            </button>
            {panes}
            {foot !== null && <footer class="ac-foot">{foot}</footer>}
          </div>
        ) : (
          list
        )
      ) : (
        <div class={lesson !== null ? 'ac-grid has-run' : 'ac-grid'}>
          {list}
          {panes}
        </div>
      )}
      {!isEmpty && !(isNarrow && isOpen) && <Standings standings={flows.standings} />}
      {!(isNarrow && isOpen) && <LearningPanel engine={engine} realm={realm} learning={learning} blockedImport={data.importing.blocked} onImport={quest => ask({ kind: 'import', quest })} onBlocked={tell} />}
      {asking?.kind === 'import' && <ImportSheet engine={engine} realm={realm} hasPractice={data.hasPractice} first={asking.quest} isBusy={pending !== null} problem={askProblem} onImport={choice => void importEvidence(choice)} onCancel={closeAsk} />}
      {asking?.kind === 'why' && <WhyDialog isBusy={pending !== null} problem={askProblem} onRun={why => void run(why)} onCancel={closeAsk} />}
      {asking?.kind === 'remove' && row !== null && (
        <Confirm title={t.academy.removeTitle} doLabel={t.academy.removeDo} isBusy={pending !== null} problem={askProblem} onDo={() => void remove()} onCancel={closeAsk}>
          <p>{t.academy.removeLine}</p>
          {row.affects.lessons.length > 0 && <p>{t.academy.removeAffects(row.affects.lessons, row.affects.results)}</p>}
          {row.affects.isInUse && <p>{t.academy.removeInUse}</p>}
        </Confirm>
      )}
      {asking?.kind === 'reject' && lesson !== null && (
        <Confirm title={t.academy.rejectTitle(lesson.name)} doLabel={t.academy.rejectDo} isBusy={pending !== null} problem={askProblem} onDo={() => void reject()} onCancel={closeAsk}>
          <p>{t.academy.rejectLine}</p>
        </Confirm>
      )}
      {approving !== undefined && (
        <Confirm title={t.academy.approveTitle(approving.lesson.name, realm.name)} doLabel={t.academy.approveDo} isBusy={pending !== null} problem={askProblem} onDo={() => void approve()} onCancel={closeAsk}>
          <p>{t.academy.profileChange(profileNow, t.academy.lessonProfile(approving.lesson.name, shortHash(approving.run.candidate)))}</p>
          <p>{t.academy.approveLine}</p>
        </Confirm>
      )}
      {asking?.kind === 'rollBack' && (
        <Confirm title={t.academy.rollBackTitle(realm.name)} doLabel={t.academy.rollBackDo} isBusy={pending !== null} problem={askProblem} onDo={() => void rollBack()} onCancel={closeAsk}>
          <p>{t.academy.profileChange(profileNow, t.academy.earlierProfile(shortHash(inUse.before)))}</p>
        </Confirm>
      )}
    </main>
  )
}
