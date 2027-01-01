import { useEffect, useState } from 'preact/hooks'

import { CLOUD_BRAINS } from '../../../../../shared/chat'
import type { ChatJob } from '../../../../../shared/chat'
import type { HelperAnswer, HelperDoing, HelperJob } from '../../../../../shared/engine_api'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { HelperAsks } from '../../../guild/presentation/widgets/helper_asks'
import { HelperFace } from '../../../realm/presentation/widgets/helper_face'
import { CHAT_NAMES } from '../../domain/chat_people'

const MINUTE = 60_000
const TICK_MS = 15_000
const minutesOf = (from: number, to: number): number => Math.max(0, Math.round((to - from) / MINUTE))

export const Steps = ({ did }: { did: readonly HelperDoing[] }) => (did.length === 0 ? null : (
  <details class="chat-steps">
    <summary>{t.chat.stepsDone}</summary>
    <ul>{did.map((one, i) => <li key={i}>{t.guild.doing(one.kind, one.target).replace(/…$/, '')}</li>)}</ul>
  </details>
))

export const Changed = ({ paths, onOpen }: { paths: readonly string[]; onOpen: (path: string) => void }) => (paths.length === 0 ? null : (
  <p class="chat-files">
    <span class="chat-changed">{t.chat.changedFiles(paths.length)}</span>
    {paths.map(path => <button key={path} type="button" class="chip-btn" title={path} onClick={() => onOpen(path)}>{path.slice(path.lastIndexOf('/') + 1)}</button>)}
  </p>
))

// What a helper's work came to, under its last words.
export const WorkDone = ({ job, onOpen }: { job: ChatJob; onOpen: (path: string) => void }) => (
  <>
    <Changed paths={job.changed} onOpen={onOpen} />
    <p class="chat-doing">{t.chat.workLine(job.steps, minutesOf(job.started, job.finished))}</p>
    <Steps did={job.did} />
  </>
)

type Props = {
  job: HelperJob
  onAnswer: (asked: string, answer: HelperAnswer) => Promise<string | null>
  onStop: () => void
  onOpen: (path: string) => void
  onWeb: (url: string) => void
}

// A helper at work, at the end of the talk: what it does now, what it said on
// the way, and what it waits for.
export const ChatWork = ({ job, onAnswer, onStop, onOpen, onWeb }: Props) => {
  const name = CHAT_NAMES[job.helper]
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)

    return () => clearInterval(timer)
  }, [])
  const isAsking = job.asks.length > 0

  return (
    <div class="chat-line now" role="group" aria-label={t.chat.atWork(name)}>
      <span class="chat-face" aria-hidden="true"><HelperFace id={job.helper} mood={isAsking ? 'asking' : 'working'} size={40} /></span>
      <div class="chat-say chat-work">
        <p class="chat-who"><b>{name}</b> <span class="chat-by" title={t.chat.byTitle(CLOUD_BRAINS.claude)}>{CLOUD_BRAINS.claude}</span></p>
        <p class="chat-order" title={job.order}><b>{t.chat.order}</b> {job.order}</p>
        {job.said !== null && <MarkdownText text={job.said} isWriting onWeb={onWeb} onLink={onOpen} />}
        {!isAsking && <p class="chat-doing"><Spinner /> <span>{job.doing === null ? t.guild.starting : t.guild.doing(job.doing.kind, job.doing.target)}</span></p>}
        {job.unread > 0 && <p class="hint">{t.chat.unread(job.unread, isAsking)}</p>}
        <p class="chat-doing">
          <span>{t.chat.workLine(job.steps, minutesOf(job.started, now))}</span>
          <button type="button" class="chip-btn" onClick={onStop}>{t.chat.stopNamed(name)}</button>
        </p>
        <Changed paths={job.changed} onOpen={onOpen} />
        <Steps did={job.did} />
        {/* Last, next to the box the answer is typed in. */}
        <div aria-live="polite"><HelperAsks name={name} asks={job.asks} canType onAnswer={onAnswer} /></div>
      </div>
    </div>
  )
}
