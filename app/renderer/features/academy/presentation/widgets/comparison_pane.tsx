import type { ComponentChildren, Ref } from 'preact'
import { useEffect, useState } from 'preact/hooks'

import type { AcademyCost, AcademyDetails, AcademyLesson, AcademyLive, AcademyRun } from '../../../../../shared/academy'
import { t } from '../../../../l10n/en'
import { chipOf, dayOf, points, shortHash, spentOf } from '../../domain/academy_text'
import { SourceChip } from './academy_list'
import { Act } from './act'

const Chip = ({ run, isLive }: { run: AcademyRun; isLive: boolean }) => {
  const { kind, mark, word } = chipOf(run, isLive)

  return (
    <span class={`tag plain ac-chip ${kind}`}>
      <span aria-hidden="true">{mark}</span> {word}
    </span>
  )
}

const Progress = ({ live }: { live: AcademyLive }) => {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000)

    return () => clearInterval(tick)
  }, [])

  return (
    <>
      <p aria-live="polite">
        <b>{live.phase === 'stopping' ? t.academy.stopping : live.phase === 'starting' ? t.academy.startingRun : t.academy.pair(live.pair, live.pairs)}</b>
        {(live.phase === 'original' || live.phase === 'lesson') && <> {t.academy.turns[live.phase](live.pair)}</>}
      </p>
      <progress class="ac-bar" max={live.maxCalls} value={live.calls} aria-label={t.academy.progressLabel} />
      <p class="card-note">
        {t.academy.calls(live.calls, live.maxCalls)} · {spentOf(live, now)}
      </p>
      <p class="card-note">{t.academy.lockedLine}</p>
    </>
  )
}

const costWords = (cost: AcademyCost) => t.academy.costOf(t.academy.minutes(cost.ms), t.academy.tokens(cost.tokens))

// What the verdict rests on, for a real comparison.
const Details = ({ details, compares }: { details: AcademyDetails; compares: AcademyRun['compares'] }) => (
  <>
    <table class="ac-families">
      <caption>{t.academy.byFamily}</caption>
      <thead>
        <tr>
          <th scope="col">{t.academy.familyLabel}</th>
          <th scope="col">{t.academy.sides[compares].before}</th>
          <th scope="col">{t.academy.sides[compares].after}</th>
        </tr>
      </thead>
      <tbody>
        {details.families.map(f => (
          <tr key={f.name}>
            <th scope="row">
              {f.name}
              {f.isTarget && <span class="card-note"> · {t.academy.target[compares]}</span>}
              {f.noScore > 0 && <span class="card-note"> · {t.academy.noScore(f.noScore)}</span>}
            </th>
            <td>{t.academy.familyOf(f.before, f.of)}</td>
            <td>{t.academy.familyOf(f.after, f.of)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {details.gain !== null && details.interval !== null && <p>{t.academy.gain(t.academy.target[compares], points(details.gain), points(details.interval[0]), points(details.interval[1]))}</p>}
    <p class="card-note">{t.academy.kinds(details.kinds, details.kindsNeeded)}</p>
    <p class="card-note">{t.academy.cost(t.academy.sides[compares], costWords(details.costs.before), costWords(details.costs.after))}</p>
    {details.blockers.length > 0 && (
      <details>
        <summary>{t.academy.blockers}</summary>
        <ul class="ac-blockers">
          {details.blockers.map(one => (
            <li key={one}>{one}</li>
          ))}
        </ul>
      </details>
    )}
  </>
)

const Result = ({ run }: { run: AcademyRun }) => (
  <>
    {/* A stopped or interrupted run says how far it got; its counts would read as a result. */}
    {run.compares === 'picking' && <p class="card-note">{t.academy.pickingLine}</p>}
    <p>{run.says}</p>
    {run.why !== null && <p class="card-note">{t.academy.whyLine(run.why)}</p>}
    {run.pairs !== null && (
      <dl class="ac-counts">
        {(['improved', 'regressed', 'tied', 'invalid'] as const).map(part => (
          <div key={part}>
            <dt>{t.academy.pairs[part]}</dt>
            <dd>{run.pairs![part]}</dd>
          </div>
        ))}
      </dl>
    )}
    <p class="card-note">
      {t.academy.critical[run.critical ?? 'unknown']} · {t.academy.costUnknown}
    </p>
    {run.details !== null && <Details details={run.details} compares={run.compares} />}
    <details>
      <summary>{t.academy.provenance}</summary>
      <dl class="ac-fields">
        <div>
          <dt>{t.academy.modelLabel}</dt>
          <dd>{run.model ?? t.academy.notRecorded}</dd>
        </div>
        <div>
          <dt>{t.academy.evaluatorLabel}</dt>
          <dd>{run.evaluator}</dd>
        </div>
        <div>
          <dt>{t.academy.profilesLabel}</dt>
          <dd>
            <code>{shortHash(run.baseline)}</code> → <code>{shortHash(run.candidate)}</code>
          </dd>
        </div>
      </dl>
    </details>
  </>
)

type NextProps = {
  lesson: AcademyLesson
  live: AcademyLive | null
  pending: string | null
  keys: { run: string; stop: string }
  stopRef: Ref<HTMLButtonElement>
  runRef: Ref<HTMLButtonElement>
  onRun: () => void
  onStop: () => void
  onBlocked: (reason: string) => void
}

// The one thing to do next: Stop while this lesson is compared, otherwise run it.
export const NextAction = ({ lesson, live, pending, keys, stopRef, runRef, onRun, onStop, onBlocked }: NextProps) =>
  live !== null && live.run === lesson.runs[0]?.id ? (
    <Act key="stop" buttonRef={stopRef} label={t.academy.stop} blocked={null} isBusy={live.phase === 'stopping'} busyLabel={t.academy.stopping} keys={keys.stop} onPress={onStop} onBlocked={onBlocked} />
  ) : (
    <Act
      key="run"
      buttonRef={runRef}
      label={lesson.runs.length === 0 ? t.academy.run : t.academy.runAgain}
      blocked={lesson.can.run.blocked}
      isPrimary
      isBusy={pending === 'run'}
      busyLabel={t.academy.startingShort}
      keys={keys.run}
      onPress={onRun}
      onBlocked={onBlocked}
    />
  )

type Props = {
  lesson: AcademyLesson
  live: AcademyLive | null
  pending: string | null
  next: ComponentChildren
  onApprove: (run: AcademyRun) => void
  onBlocked: (reason: string) => void
}

export const ComparisonPane = ({ lesson, live, pending, next, onApprove, onBlocked }: Props) => {
  const [run, ...earlier] = lesson.runs
  const isLive = run !== undefined && live?.run === run.id

  return (
    <section class="ac-pane ac-compare panel" aria-labelledby="ac-compare-title">
      <header class="ac-pane-top">
        <h2 id="ac-compare-title">{lesson.source === 'synthetic' ? t.academy.practiceRun : t.academy.comparison}</h2>
        {run !== undefined && <Chip run={run} isLive={isLive} />}
        {run?.isPractice === true && <SourceChip source="synthetic" />}
      </header>
      {run === undefined ? <p>{t.academy.notComparedLine}</p> : isLive ? <Progress live={live} /> : <Result run={run} />}
      {next !== null && <div class="ac-actions">{next}</div>}
      {run !== undefined && !isLive && run.state === 'finished' && lesson.status !== 'rejected' && lesson.status !== 'superseded' && (
        <div class="ac-actions">
          <Act label={t.academy.approve} blocked={run.approve.blocked} isBusy={pending === 'approve'} busyLabel={t.academy.saving} onPress={() => onApprove(run)} onBlocked={onBlocked} />
        </div>
      )}
      {earlier.length > 0 && (
        <details>
          <summary>{t.academy.earlier(earlier.length)}</summary>
          <ul class="ac-earlier">
            {earlier.map(one => (
              <li key={one.id}>
                <Chip run={one} isLive={false} /> <span class="card-note">{dayOf(one.started)}</span>
                <p>{one.says}</p>
                {one.why !== null && <p class="card-note">{t.academy.whyLine(one.why)}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
