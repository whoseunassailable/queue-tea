import { useEffect, useState } from 'preact/hooks'
import type { BranchState } from '../../../../../shared/branches'
import type { EngineApi } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { ROUTES, hrefOf } from '../../../../config/routing/routes'
import { useOnMac } from '../../../../core/widgets/on_mac'
import { PageHeader } from '../../../../core/widgets/page_header'
import { ReadView } from '../../../../core/widgets/read_view'
import { Empty, Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { openLabel } from '../../../quests/domain/flow_lines'
import type { QuestActions } from '../../../quests/presentation/state_management/flow_keys'
import { FlowCard } from '../../../quests/presentation/widgets/flow_card'
import type { QuestFlow, ReadableView } from '../../../workspace/state_management/workspace_store'
import { BRANCH_POLL_MS } from '../../domain/constants'
import { BranchGraph } from '../widgets/branch_graph'
import { BranchReview } from '../widgets/branch_review'
import { FreeSpace } from '../widgets/free_space'

export const BranchesPage = ({ view, actions, engine, flow, onOpen }: { view: ReadableView; actions: QuestActions; engine: EngineApi; flow: QuestFlow | undefined; onOpen: (id: string) => void }) => {
  const onMac = useOnMac()
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState<BranchState | 'all'>('all')
  const [isFreeing, setFreeing] = useState(false)
  const read = useEngineRead(engine, () => engine.readBranches(view.key), [view.key])
  useEffect(() => { if (selected || isFreeing) return; const timer = window.setInterval(read.refresh, BRANCH_POLL_MS); return () => window.clearInterval(timer) }, [read.refresh, selected, isFreeing])
  const [showProblem, setShowProblem] = useState<string | null>(null)
  useEffect(() => { setSelected(null); setFreeing(false); setShowProblem(null) }, [view.key])
  const hasFailed = read.load.status === 'failed'
  const seen = read.load.status === 'ready' ? read.load.data : null
  // The filter and when the branches were last looked at sit in the header's
  // tools row, like every page's filters, not loose on the sky.
  const hasNoRepository = seen?.noRepository === true
  const tools = seen !== null && !hasNoRepository && <>
    {seen.tasks.length > 0 && <label class="branch-filter">{t.branches.filter}<select class="chip-select" value={filter} onChange={e => setFilter(e.currentTarget.value as BranchState | 'all')}><option value="all">{t.branches.all}</option>{(Object.keys(t.branches.states) as BranchState[]).map(state => <option key={state} value={state}>{t.branches.states[state]}</option>)}</select></label>}
    <p class="hint branch-observed" role="status">{t.branches.observed(seen.at)}</p>
  </>
  const showFolder = () => void ask(engine, () => engine.showBranchFolder(view.key)).then(answer => setShowProblem(answer.ok ? null : answer.message))
  return <main class="branch-page">
    <PageHeader
      title={t.branches.title}
      meta={t.branches.meta(view.name, read.load.status === 'ready' ? view.activeQuests.length : 0)}
      actions={<>
        {!hasNoRepository && <button type="button" class="btn" onClick={() => setFreeing(true)}>{t.branches.space.open}</button>}
        {!hasFailed && <button type="button" class="btn" onClick={read.refresh}>{t.branches.reread}</button>}
      </>}
      lede={t.branches.line}
      tools={tools}
    />
    {flow && <FlowCard flow={flow} actions={actions} />}
    {hasFailed ? <Failed isSlot title={t.branches.failedTitle} message={t.branches.failedLine} hint={showProblem ?? undefined} onRetry={() => { setShowProblem(null); read.retry() }}>
      <button type="button" class="btn" onClick={showFolder}>{t.branches.showInFinder(onMac)}</button>
    </Failed> : <ReadView read={read} line={t.branches.reading}>{graph => <>
      {graph.noRepository ? <Empty isSlot title={t.branches.noRepositoryTitle} line={t.branches.noRepositoryLine} /> : graph.tasks.length === 0 ? <Empty isSlot title={t.branches.emptyTitle} line={t.branches.emptyLine}>
        <a class="btn primary" href={hrefOf(ROUTES.quests)}>{t.branches.toQuests}</a>
      </Empty> : <>
        <BranchGraph graph={graph} realm={view.key} onSelect={setSelected} />
        <ul class="branch-cards">{graph.tasks.filter(q => filter === 'all' || q.state === filter).map(quest => {
          const active = view.activeQuests.find(q => q.id === quest.id)
          return <li key={quest.id}><article class={`panel branch-card ${quest.state}`} aria-label={quest.title}>
            <div class="sec-row"><span class={`branch-state ${quest.state === 'working' ? 'observed-working' : ''}`}>{t.branches.states[quest.state]}</span></div>
            <h3><button type="button" class="title-btn" onClick={() => setSelected(quest.id)}>{quest.title}</button></h3>
            <p class="mono">{quest.branch} → {quest.base ?? t.branches.unknown}</p>
            <p class="hint">{quest.head ? t.branches.counts(quest.commits, quest.changed) : t.branches.missingRef}</p>
            {quest.fork && <p class="hint">{t.branches.fork(quest.fork)}</p>}
            {quest.latest && <p class="branch-latest mono">{quest.latest}</p>}
            <div class="q-actions">
              <button type="button" class="btn primary" onClick={() => setSelected(quest.id)}>{t.branches.review}</button>
              {active && <button type="button" class="btn" disabled={flow?.kind === 'working'} onClick={() => actions.onOpenClaude(active)}>{openLabel(active, (active.session ?? view.session).state)}</button>}
              {quest.state === 'queued' && <button type="button" class="btn" onClick={() => onOpen(quest.id)}>{t.nav.quests}</button>}
            </div>
          </article></li>
        })}</ul>
        {!graph.tasks.some(q => filter === 'all' || q.state === filter) && <p>{t.branches.noMatch}</p>}
      </>}
    </>}</ReadView>}
    {isFreeing && <FreeSpace engine={engine} realm={view.key} onClose={() => { setFreeing(false); read.refresh() }} />}
    {selected && <BranchReview key={selected} engine={engine} realm={view.key} id={selected} onClose={() => { setSelected(null); read.refresh() }} />}
  </main>
}
