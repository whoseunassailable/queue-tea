import { useEffect, useId, useRef, useState } from 'preact/hooks'

import type { ActiveQuest, EngineApi, QuestFacts, Reply, SessionInfo } from '../../../../../shared/engine_api'
import { INSTRUCTION_CHARS } from '../../../../../shared/terminal'
import type { TerminalInfo } from '../../../../../shared/terminal'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { ACTIVITY_REFRESH_MS, LINES_REFRESH_MS } from '../../../../core/constants/constants'
import { formatMinutes } from '../../../../core/domain/format'
import { Dialog } from '../../../../core/widgets/dialog'
import { MenuButton } from '../../../../core/widgets/menu_button'
import { Failed, Loading, Notice, Spinner } from '../../../../core/widgets/states'
import { StepLine } from '../../../../core/widgets/step_line'
import { t } from '../../../../l10n/en'
import { useLook } from '../../../files/presentation/state_management/use_place'
import { eventsOf, stepsOf, timeText } from '../../../quests/domain/quest_run'
import type { RunInput } from '../../../quests/domain/quest_run'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import { JudgementCard } from '../../../quests/presentation/widgets/judgement_card'
import type { Terminals } from '../../../terminal/presentation/state_management/use_terminals'
import { TerminalView } from '../../../terminal/presentation/widgets/terminal_view'
import { isRunning, runStateOf } from '../../domain/realm_view'
import { RunChanges } from './run_changes'

export type RunTab = 'activity' | 'changes' | 'terminal'
const RUN_TABS: readonly RunTab[] = ['activity', 'changes', 'terminal']

const inputOf = (facts: QuestFacts, active: ActiveQuest): RunInput => ({
  started: active.started,
  stages: (facts.recipe?.stages ?? []).map(({ id, mark }) => ({ name: t.recipe.stages[id], mark })),
  steps: facts.recipe?.steps ?? [],
  checks: facts.recipe?.checks ?? [],
  commits: facts.activity.commits,
  step: facts.activity.step === null ? null : { text: `${(facts.activity.step.status === 'running' ? t.activity.doing : t.activity.done)[facts.activity.step.kind]} ${facts.activity.step.subject}`, at: facts.activity.step.at },
})

const Activity = ({ engine, realm, active, isLive }: { engine: EngineApi; realm: string; active: ActiveQuest; isLive: boolean }) => {
  const read = useEngineRead(engine, () => engine.readQuestFacts(realm, active.id), [realm, active.id])
  // Codex events arrive outside the record's watcher.
  useLook(read.refresh, isLive && active.codexSince !== null ? ACTIVITY_REFRESH_MS : LINES_REFRESH_MS)
  if (read.load.status === 'loading') return <Loading line={t.realm.readingRun} />
  if (read.load.status === 'failed') return <Failed message={read.load.message} onRetry={read.retry} />
  const facts = read.load.data
  const input = inputOf(facts, active)
  const steps = stepsOf(input)
  const events = eventsOf(input)

  return (
    <div class="rw-activity">
      {read.note !== null && <Notice line={read.note} onRetry={read.refresh} />}
      {/* The card above asks that one already, with its buttons. */}
      {facts.recipe?.attention.filter(one => one.kind !== 'looksDone' || active.review === null).map((one, i) => (
        <p key={i} class="warning-strip panel" role="status">
          <span class="grow">
            <b>{t.recipe.attentionLabel}</b> {one.kind === 'looksDone' ? t.recipe.attention.looksDone : `${t.recipe.attention[one.kind]}: ${one.text}`}
          </span>
        </p>
      ))}
      {facts.activity.step !== null && <StepLine step={facts.activity.step} />}
      <div class="rw-two">
        <section>
          <h3>{t.realm.steps}</h3>
          {steps.length === 0 && <p class="hint">{t.realm.noSteps}</p>}
          <ol class="rw-steps">
            {steps.map((step, i) => (
              <li key={i} class={step.mark} aria-current={step.mark === 'now' ? 'step' : undefined}>
                <span class="rw-step-mark" aria-hidden="true">{step.mark === 'done' ? '✓' : step.mark === 'failed' ? '!' : ''}</span>
                <span>{step.text} <span class="sr">{t.realm.marks[step.mark]}</span></span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>{t.realm.happened}</h3>
          {events.length === 0 && <p class="hint">{t.realm.nothingYet}</p>}
          <ul class="rw-events">
            {events.map((event, i) => (
              <li key={i} class={event.isOk === false ? 'failed' : undefined}>
                <time dateTime={new Date(event.at).toISOString()}>{t.realm.at(event.at)}</time>
                <span>{t.realm.event(event.kind, event.text, event.isOk)}</span>
              </li>
            ))}
          </ul>
          {facts.activity.gitUnavailable && <p class="hint">{t.realm.noCommits}</p>}
        </section>
      </div>
    </div>
  )
}

// Apart, so only this is drawn again each second.
const SessionTime = ({ opened }: { opened: number }) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000)

    return () => clearInterval(timer)
  }, [])

  return <span class="rw-time" title={t.realm.sessionTime}>{timeText(now - opened)}</span>
}

type Props = {
  engine: EngineApi
  realm: string
  active: ActiveQuest
  session: TerminalInfo | null
  // Its terminal, which stays when the session is over.
  drawn: TerminalInfo | null
  recordSession: SessionInfo
  terminals: Terminals
  actions: QuestActions
  tab: RunTab
  onTab: (tab: RunTab) => void
  // An instruction that was typed and not sent, kept while you look elsewhere.
  draft: string
  // onlyOver: these words, and only while the draft is still those.
  onDraft: (text: string, onlyOver?: string) => void
  onOpenFile: (path: string) => void
  onProblem: (message: string) => void
}

// One quest while it runs: what it did, what it changed, its terminal, and a
// box to tell its session more. Leaving this view ends nothing.
export const RunPane = ({ engine, realm, active, session, drawn, recordSession, terminals, actions, tab, onTab, draft, onDraft, onOpenFile, onProblem }: Props) => {
  const [text, setText] = useState(draft)
  useEffect(() => onDraft(text), [text])
  const [problem, setProblem] = useState<string | null>(null)
  const [isBusy, setBusy] = useState(false)
  const [isStopping, setStopping] = useState(false)
  const [focusKey, setFocusKey] = useState(0)
  const isHere = useRef(true)
  useEffect(() => () => { isHere.current = false }, [])
  const tabsId = useId()
  const state = runStateOf(active, session)
  // One main button: while it asks whether it is done, that is the card's.
  const mainButton = active.review === null ? 'btn primary' : 'btn'
  const isOutside = session === null && (active.session?.state ?? recordSession.state) !== 'none'
  // What main answered, or null with the reason under the box.
  const work = async <T,>(run: () => Promise<Reply<T>>): Promise<{ data: T } | null> => {
    if (isBusy) return null
    setBusy(true)
    const answer = await ask(engine, run)
    setBusy(false)
    // With this view gone, the reason has nowhere else to show.
    if (!answer.ok && !isHere.current) onProblem(answer.message)
    setProblem(answer.ok ? null : answer.message)

    return answer.ok ? { data: answer.data } : null
  }
  const openHere = async () => {
    const opened = await work(() => engine.openClaude(realm, active.id, true))
    if (opened === null) return
    if (opened.data.kind === 'opened' && opened.data.terminal === 'inside') onTab('terminal')
    else if (opened.data.kind === 'opened') onProblem(t.realm.cameForward)
    else if (isHere.current) setProblem(t.realm.openFailed)
    else onProblem(t.realm.openFailed)
  }
  const send = async () => {
    if (session === null) return
    if (text.trim() === '') return setProblem(t.realm.sayFirst)
    if (text.length > INSTRUCTION_CHARS) return setProblem(t.chat.tooLong(INSTRUCTION_CHARS))
    // Words typed while it was on its way are the next instruction.
    if ((await work(() => engine.tellSession(session.id, text))) === null) return
    if (isHere.current) setText(now => (now === text ? '' : now))
    else onDraft('', text)
  }
  const takeOver = () => {
    onTab('terminal')
    setFocusKey(key => key + 1)
  }
  const stop = async () => {
    setStopping(false)
    if (session === null) return
    const running = await terminals.close(session.id, true)
    if (running !== null) onProblem(t.realm.stillRuns)
  }

  return (
    <section class="rw-run panel" aria-label={active.title}>
      <header class="rw-run-head">
        <div class="rw-name">
          <h2>{active.title}</h2>
          <small>
            <span class={`rw-dot ${state}`} aria-hidden="true" /> {t.realm.runs[state]}
            {active.branch !== null && <> · <span class="mono">{active.branch}</span></>} · {session === null ? formatMinutes(active.minutes) : <SessionTime opened={session.opened} />}
          </small>
        </div>
        <MenuButton
          label="⋯"
          ariaLabel={t.realm.moreFor(active.title)}
          choices={[
            { key: 'finish', label: t.actions.finish, onPick: () => actions.onFinish(active) },
            { key: 'back', label: t.actions.back, onPick: () => actions.onBack(active) },
            { key: 'other', label: active.codexSince === null ? t.actions.continueCodex : t.actions.continueClaude, onPick: () => actions.onContinueIn(active, active.codexSince === null ? 'codex' : 'claude') },
            { key: 'seal', label: t.actions.seal, isAfterBreak: true, onPick: () => actions.onSealActive(active) },
          ]}
        />
      </header>
      <div class={active.review === null ? 'rw-run-mid' : 'rw-run-mid asks'}>
        {active.review !== null && <JudgementCard active={active} session={active.session ?? recordSession} actions={actions} kind="compact" hasOpen={false} />}
        <div class="rw-tabs" role="tablist" aria-label={t.realm.runTabs}>
          {RUN_TABS.map((one, i) => (
            <button
              key={one}
              type="button"
              role="tab"
              id={`${tabsId}-${one}`}
              aria-selected={one === tab}
              aria-controls={`${tabsId}-panel`}
              tabIndex={one === tab ? 0 : -1}
              onClick={() => onTab(one)}
              onKeyDown={event => {
                const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
                const next = RUN_TABS[(i + step + RUN_TABS.length) % RUN_TABS.length]
                if (step === 0 || next === undefined) return
                event.preventDefault()
                onTab(next)
                event.currentTarget.parentElement?.querySelector<HTMLElement>(`[id="${tabsId}-${next}"]`)?.focus()
              }}
            >
              {t.realm.tabs[one]}
            </button>
          ))}
        </div>
        <div class={`rw-run-body ${tab}`} role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`} tabIndex={tab === 'terminal' ? undefined : 0}>
          {tab === 'activity' && <Activity engine={engine} realm={realm} active={active} isLive={isRunning(state)} />}
          {tab === 'changes' && <RunChanges engine={engine} place={{ realm, questId: active.id }} onOpenFile={onOpenFile} />}
          {tab === 'terminal' && drawn !== null && <TerminalView key={drawn.id} terminal={drawn} screens={terminals.screens} focusKey={focusKey} onFocused={() => setFocusKey(0)} />}
          {tab === 'terminal' && drawn === null && <p class="hint">{isOutside ? t.realm.outside : t.realm.noSession}</p>}
        </div>
      </div>
      {session === null ? (
        <div class="rw-tell">
          <p class="hint">{isOutside ? t.realm.outsideLine : t.realm.noSessionLine}</p>
          <div class="rw-buttons">
            {isOutside ? (
              <button type="button" class="btn" disabled={isBusy} onClick={() => actions.onOpenClaude(active)}>{t.realm.bringForward}</button>
            ) : (
              <button type="button" class={mainButton} disabled={isBusy} onClick={() => void openHere()}>
                {isBusy && <Spinner />} {active.codexSince === null ? t.realm.openHere : t.realm.openCodexHere}
              </button>
            )}
          </div>
          {problem !== null && <p class="field-error" role="alert">{problem}</p>}
        </div>
      ) : (
        <form class="rw-tell" onSubmit={event => { event.preventDefault(); void send() }}>
          <textarea
            rows={2}
            value={text}
            placeholder={t.realm.tellPlaceholder(session.name)}
            aria-label={t.realm.tell(session.name)}
            aria-invalid={problem !== null}
            onInput={event => { setText(event.currentTarget.value); setProblem(null) }}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
              event.preventDefault()
              void send()
            }}
          />
          {problem !== null && <p class="field-error" role="alert">{problem}</p>}
          <div class="rw-buttons">
            <button type="submit" class={mainButton} disabled={isBusy}>{t.realm.send}</button>
            <span class="grow" />
            <button type="button" class="btn" disabled={isBusy} title={t.realm.pauseTitle} onClick={() => void work(() => engine.pauseSession(session.id))}>{t.realm.pause}</button>
            <button type="button" class="btn" onClick={() => setStopping(true)}>{t.realm.stop}</button>
            <button type="button" class="btn" title={t.realm.takeOverTitle} onClick={takeOver}>{t.realm.takeOver}</button>
          </div>
        </form>
      )}
      {isStopping && (
        <Dialog title={t.realm.stopTitle(active.title)} onCancel={() => setStopping(false)} onSubmit={() => void stop()}>
          <p>{t.realm.stopLine}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setStopping(false)}>{t.realm.keepRunning}</button>
            <button type="submit" class="btn primary">{t.realm.stop}</button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
