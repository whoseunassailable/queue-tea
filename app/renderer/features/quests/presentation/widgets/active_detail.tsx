import { useEffect } from 'preact/hooks'

import type { ActiveFacts, ActiveQuest, EngineApi } from '../../../../../shared/engine_api'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { ACTIVITY_REFRESH_MS, LINES_REFRESH_MS } from '../../../../core/constants/constants'
import { dayAndTime, formatMinutes } from '../../../../core/domain/format'
import { t } from '../../../../l10n/en'
import { Spinner } from '../../../../core/widgets/states'
import type { QuestEdits } from '../state_management/quest_edits'
import { DueControl } from './due_control'
import { HelperToggles } from './helper_toggles'
import { PriorityControl } from './priority_control'
import { QuestNotes } from './quest_notes'
import { RecipePanel } from './recipe_panel'
import { TastePanel } from './taste_panel'
import { TestProfileControl } from './test_profile_control'

// Testing time is the checks' own run; building time is the clock's minutes
// outside them. Codex's checks aren't timed, so the row waits for Claude Code.
const Facts = ({ facts, active }: { facts: ActiveFacts; active: ActiveQuest }) => (
  <dl class="facts">
    <dt>{t.notes.timeLabel}</dt>
    <dd>{t.notes.time(formatMinutes(facts.minutes), facts.started === null ? null : dayAndTime(facts.started), formatMinutes(facts.today))}</dd>
    {active.codexSince === null && (
      <>
        <dt>{t.notes.testingLabel}</dt>
        <dd>{active.testingMinutes === 0 ? t.notes.noChecks : t.notes.testing(formatMinutes(active.testingMinutes), formatMinutes(Math.max(0, facts.minutes - active.minutesInChecks)))}</dd>
      </>
    )}
    <dt>{t.notes.effortLabel}</dt>
    <dd>{t.notes.effort(facts.improvingMessages, facts.understandingMessages)}</dd>
    <dt>{t.notes.filesLabel}</dt>
    <dd>{t.notes.files(facts.filesRead, facts.filesChanged)}</dd>
    {facts.lines !== null && (
      <>
        <dt>{t.notes.linesLabel}</dt>
        <dd>{t.notes.lines(facts.lines.added, facts.lines.removed, facts.lines.since)}</dd>
      </>
    )}
    {facts.git !== null && (
      <>
        <dt>{t.notes.gitLabel}</dt>
        <dd class="mono">{facts.git.head ?? facts.git.branch}</dd>
      </>
    )}
  </dl>
)

const NotCommitted = ({ git }: { git: NonNullable<ActiveFacts['git']> }) => {
  if (git.uncommittedCount === 0) return null
  const hidden = git.uncommittedCount - git.uncommitted.length

  return (
    <details class="notes">
      <summary>{t.notes.uncommitted(git.uncommittedCount)}</summary>
      <div class="files">
        {git.uncommitted.map(file => (
          <span key={file}>{file}</span>
        ))}
        {hidden > 0 && <span>{t.flow.more(hidden)}</span>}
      </div>
    </details>
  )
}

type Props = { engine: EngineApi; realm: string; active: ActiveQuest; isSaved: boolean; edits: QuestEdits; hasTitle?: boolean }

// The quest in hand, in full. Its actions stay on the card beside it. hasTitle:
// false under a card that has just said its name.
export const ActiveDetail = ({ engine, realm, active, isSaved, edits, hasTitle = true }: Props) => {
  const read = useEngineRead(engine, () => engine.readQuestFacts(realm, active.id), [realm, active.id])
  // Codex events arrive outside the record watcher; keep that feed live.
  useEffect(() => {
    const timer = setInterval(read.refresh, active.codexSince ? ACTIVITY_REFRESH_MS : LINES_REFRESH_MS)

    return () => clearInterval(timer)
  }, [read.refresh, active.codexSince])
  const facts = read.load.status === 'ready' ? read.load.data : null

  return (
    <aside class="detail panel" aria-label={t.detail.label}>
      {hasTitle && <p class="d-kind">{active.isBoss ? t.quest.boss : t.quest.active}</p>}
      {hasTitle && <h2 class="d-title" tabIndex={-1}>{active.title}</h2>}
      <div class="d-chips">
        <PriorityControl title={active.title} priority={active.priority} isSaved={isSaved} onPick={priority => void edits.setPriority(realm, active, priority)} />
        <span class="d-est">{t.difficulty[active.difficulty]}</span>
      </div>
      <h3>{t.helpers.label}</h3>
      <HelperToggles on={active.helpers} onChange={helpers => edits.edit(realm, active, { helpers })} />
      <h3>{t.testProfile.label}</h3>
      <TestProfileControl profile={active.testProfile} onChange={testProfile => edits.edit(realm, active, { testProfile })} />
      <DueControl key={active.id} due={active.due} onChange={due => edits.edit(realm, active, { due })} />
      <hr />
      {read.load.status === 'loading' && <p class="hint" role="status"><Spinner />{t.loading.stillReading}</p>}
      {read.load.status === 'failed' && <p class="hint" role="alert">{read.load.message}</p>}
      {read.load.status === 'ready' && read.note !== null && <p class="hint" role="alert">{read.note}</p>}
      <button type="button" class="link-btn" disabled={read.isRefreshing || read.load.status === 'loading'} onClick={read.load.status === 'failed' ? read.retry : read.refresh}>
        {read.isRefreshing && <Spinner />}{read.isRefreshing ? t.detail.refreshing : t.detail.refresh}
      </button>
      {facts?.recipe != null && <RecipePanel engine={engine} recipe={facts.recipe} session={active.session?.state ?? 'none'} isWithCodex={active.codexSince !== null} />}
      {facts?.recipe != null && <TastePanel engine={engine} realm={realm} questId={active.id} questTitle={active.title} recipe={facts.recipe} onChanged={read.refresh} />}
      {facts?.active != null && <Facts facts={facts.active} active={active} />}
      {facts?.active?.git != null && <NotCommitted git={facts.active.git} />}
      {facts !== null && <QuestNotes facts={facts} />}
    </aside>
  )
}
