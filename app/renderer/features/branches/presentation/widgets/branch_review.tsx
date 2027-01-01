import { useEffect, useState } from 'preact/hooks'
import type { BranchReview as Review } from '../../../../../shared/branches'
import type { EngineApi } from '../../../../../shared/engine_api'
import { ask } from '../../../../core/api/engine_client'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { ReadView } from '../../../../core/widgets/read_view'
import { Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { BRANCH_POLL_MS, MESSAGE_LIMIT, PREVIEW_SHOWN } from '../../domain/constants'
import { MergeReview } from './merge_review'
import { StepLine } from '../../../../core/widgets/step_line'

type Tab = keyof typeof t.branches.tabs
const ReviewContents = ({ engine, realm, review, onTarget, onRefresh, onAdopt }: { engine: EngineApi; realm: string; review: Review; onTarget: (target: string) => void; onRefresh: () => void; onAdopt: (review: Review) => void }) => {
  const [tab, setTab] = useState<Tab>('overview')
  const [selected, setSelected] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [messageError, setMessageError] = useState<string | null>(null)
  const [idleFor, setIdleFor] = useState<string | null>(null)
  const idle = idleFor === review.fingerprint
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [operationId, setOperationId] = useState<string | null>(review.operation?.id ?? null)
  // Claude's proposal fills the form once, and a newer one replaces it only
  // while the form still holds nothing or the last proposal unedited.
  const proposal = review.proposal ?? null
  const proposalKey = proposal && `${proposal.at}\n${proposal.message}\n${proposal.files.join('\n')}`
  const [applied, setApplied] = useState<{ key: string; message: string } | null>(null)
  useEffect(() => {
    if (!proposal || !proposalKey || proposalKey === applied?.key) return
    if (!message.trim() || message === applied?.message) { setMessage(proposal.message); setSelected(proposal.files); setMessageError(null) }
    setApplied({ key: proposalKey, message: proposal.message })
  }, [proposalKey])
  useEffect(() => { setOperationId(review.operation?.id ?? null) }, [review.operation?.id])
  const request = { taskId: review.taskId, target: review.target, fingerprint: review.fingerprint, idleConfirmed: idle }
  const validate = () => {
    const problem = !message.trim() ? t.branches.messageRequired : message.length > MESSAGE_LIMIT ? t.branches.messageLong : null
    setMessageError(problem); return !problem
  }
  useEffect(() => { if (!busy) return; const timer = window.setInterval(onRefresh, 400); return () => window.clearInterval(timer) }, [busy, onRefresh])
  // A background reread never locks the form: the engine refuses a commit made on a stale fingerprint.
  const disabled = !!busy
  // Ticks outlive a reread; only files that are no longer changed drop out.
  const chosen = selected.filter(path => review.files.some(file => file.path === path))
  const isAllChosen = review.files.length > 0 && chosen.length === review.files.length
  return <>
    <p class="branch-direction mono">{review.source} → {review.target}</p>
    <label>{t.branches.destination}<select value={review.target} disabled={!!busy} onChange={e => onTarget(e.currentTarget.value)}>{review.targets.map(branch => <option key={branch} value={branch}>{branch}</option>)}</select></label>
    <div class="branch-tabs" role="tablist">{(Object.keys(t.branches.tabs) as Tab[]).map(name => <button type="button" role="tab" aria-selected={name === tab} class={name === tab ? 'selected' : ''} key={name} onClick={() => setTab(name)}>{t.branches.tabs[name]}</button>)}</div>
    {error && <p class="note" role="alert">{error}</p>}
    {busy && <Loading line={busy} />}
    {review.commitProgress && <section aria-label={t.branches.commitProgress}>
      <strong>{t.branches.checkStatus[review.commitProgress.status]}</strong>
      <p>{review.commitProgress.message}</p>
      <code>{review.commitProgress.command}</code>
      <pre class="live-terminal" role="log" aria-label={t.branches.commitOutput}>{review.commitProgress.output || t.branches.waitingOutput}</pre>
      {review.commitProgress.exitCode !== null && <p>{t.branches.exitCode(review.commitProgress.exitCode)}</p>}
    </section>}
    <section role="tabpanel" aria-label={t.branches.tabs[tab]}>
      {tab === 'overview' && <>
        <p><strong>{t.branches.states[review.state]}</strong></p>
        {review.step && <StepLine step={review.step} />}
        <dl class="branch-refs"><dt>{t.branches.source}</dt><dd class="mono">{review.sourceHead}</dd><dt>{t.branches.target}</dt><dd class="mono">{review.targetHead}</dd></dl>
        <p class="hint">{t.branches.localOnly}</p>
        <h3>{t.branches.commits}</h3>
        {review.commits.length ? <ul class="branch-commits">{review.commits.map(c => <li key={c.id}><code>{c.id.slice(0, 7)}</code> {c.message}</li>)}</ul> : <p>{t.branches.noCommits}</p>}
      </>}
      {tab === 'changes' && <>
        <h3>{t.branches.files}</h3>
        {review.files.length === 0 ? <p>{t.branches.noFiles}</p> : <>
          <label class="branch-confirm"><input type="checkbox" checked={isAllChosen} disabled={disabled} onChange={e => setSelected(e.currentTarget.checked ? review.files.map(file => file.path) : [])} />{t.branches.selectAll}</label>
          <ul class="branch-files">{review.files.map(file => <li key={file.path}><label><input type="checkbox" checked={chosen.includes(file.path)} disabled={disabled} onChange={e => { const checked = e.currentTarget.checked; setSelected(was => checked ? [...was, file.path] : was.filter(f => f !== file.path)) }} /><code>{file.status}</code> {file.path}</label></li>)}</ul>
          {proposal && <p class="hint" role="status">{t.branches.proposed}</p>}
          <label>{t.branches.commitMessage}<textarea value={message} disabled={disabled} onInput={e => setMessage(e.currentTarget.value)} onBlur={validate} aria-invalid={!!messageError} /></label>
          {messageError && <p role="alert">{messageError}</p>}
          <label class="branch-confirm"><input type="checkbox" checked={idle} disabled={disabled} onChange={e => setIdleFor(e.currentTarget.checked ? review.fingerprint : null)} />{t.branches.idle}</label>
          <button type="button" class="btn primary" disabled={disabled || !idle || review.state === 'working'} onClick={async () => {
            if (!validate()) return
            if (!chosen.length) { setError(t.branches.selectFiles); return }
            setBusy(t.branches.committing); setError(null)
            const answer = await ask(engine, () => engine.commitBranchFiles(realm, { ...request, files: chosen, message }))
            if (answer.ok) { onAdopt(answer.data); setMessage('') } else setError(answer.message)
            setBusy(null)
          }}>{t.branches.commitSelected}</button>
        </>}
        <details open><summary>{t.branches.diff}</summary><pre class="branch-diff">{review.diff}</pre></details>
        {review.truncated && <p role="status">{t.branches.truncated}</p>}
      </>}
      {tab === 'checks' && <>
        <p class="hint">{t.branches.checkHint}</p>
        {review.checks.length === 0 ? <p>{t.branches.noChecks}</p> : <ol class="activity-list">{review.checks.map(run => <li key={run.id}>
          <time dateTime={new Date(run.at).toISOString()}>{t.branches.checkRanAt(run.at)}</time><strong>{run.name}</strong> <span class={`activity-status ${run.status === 'succeeded' ? 'succeeded' : run.status === 'running' ? 'running' : 'failed'}`}>{t.branches.checkStatus[run.status]}</span>
          <code class="activity-subject">{run.command}</code>
          <p class="hint">{t.branches.checkedTree(run.tree.slice(0, 7))}{review.operation?.tree && run.tree !== review.operation.tree ? ` · ${t.branches.staleChecks}` : ''}</p>
          {run.exitCode !== null && <p>{t.branches.exitCode(run.exitCode)}</p>}
        </li>)}</ol>}
      </>}
    </section>
    {operationId ? <MergeReview key={operationId} engine={engine} realm={realm} id={operationId} remotes={review.remotes} onChanged={onRefresh} /> : <div class="merge-start">
      {review.blocked && <p class="note" role="status">{review.blocked}</p>}
      {!review.blocked && review.preview && review.preview.length === 0 && <p role="status">{t.branches.previewClean(review.target)}</p>}
      {review.preview && review.preview.length > 0 && <div role="status">
        <p>{t.branches.preview(review.preview.length, review.target)}</p>
        <ul class="merge-preview">{review.preview.slice(0, PREVIEW_SHOWN).map(path => <li key={path} class="mono">{path}</li>)}</ul>
        {review.preview.length > PREVIEW_SHOWN && <p class="hint">{t.branches.previewMore(review.preview.length - PREVIEW_SHOWN)}</p>}
        <p class="hint">{t.branches.previewHint}</p>
      </div>}
      {!review.blocked && <label class="branch-confirm"><input type="checkbox" checked={idle} disabled={disabled} onChange={e => setIdleFor(e.currentTarget.checked ? review.fingerprint : null)} />{t.branches.idle}</label>}
      <button type="button" class="btn primary" disabled={disabled || !!review.blocked || !idle} onClick={async () => {
        setBusy(t.branches.preparing); setError(null)
        const answer = await ask(engine, () => engine.prepareMerge(realm, request))
        if (answer.ok) { setOperationId(answer.data.operation.id); onRefresh() } else { setError(answer.message); onRefresh() }
        setBusy(null)
      }}>{t.branches.prepare}</button>
    </div>}
  </>
}

export const BranchReview = ({ engine, realm, id, onClose }: { engine: EngineApi; realm: string; id: string; onClose: () => void }) => {
  const [target, setTarget] = useState<string | null>(null)
  const read = useEngineRead(engine, () => engine.readBranch(realm, id, target), [realm, id, target])
  useEffect(() => { const timer = window.setInterval(read.refresh, BRANCH_POLL_MS); return () => window.clearInterval(timer) }, [read.refresh])
  return <Dialog title={t.branches.review} isSheet closeLabel={t.branches.close} onCancel={onClose} onSubmit={() => { /* Only a named action button may mutate Git. */ }}>
    <div class="branch-review">
      <ReadView read={read} line={t.branches.checking}>{review => <ReviewContents key={`${id}:${review.target}`} engine={engine} realm={realm} review={review} onTarget={setTarget} onRefresh={read.refresh} onAdopt={read.adopt} />}</ReadView>
    </div>
    <div class="sheet-actions"><button type="button" class="btn" onClick={read.refresh}>{t.branches.refresh}</button></div>
  </Dialog>
}
