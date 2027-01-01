import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'

import { brainKey } from '../../../../../shared/chat'
import type { Brain, ChatHelper } from '../../../../../shared/chat'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { MenuButton } from '../../../../core/widgets/menu_button'
import { Failed, Loading, Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { HelperFace } from '../../../realm/presentation/widgets/helper_face'
import { CHAT_NAMES } from '../../domain/chat_people'
import type { Chat } from '../state_management/use_chat'
import { ChatBox } from './chat_box'
import { ChatLine } from './chat_line'
import '../chat.css'

type Props = {
  chat: Chat
  realm: string
  // Adds the first quest; null once the realm has any.
  onNewQuest: (() => void) | null
  // A helper picked at the side: the box starts with its name.
  calling: { helper: ChatHelper; key: number } | null
  onCalled: () => void
  draft: string
  onDraft: (text: string, onlyOver?: string) => void
  onOpenQuest: (id: string) => void
  onOpenFile: (path: string) => void
  onWeb: (url: string) => void
  onProblem: (message: string) => void
}

const NEAR_END_PX = 80
const sizeOf = (box: HTMLElement): string => `${box.offsetWidth} ${box.offsetHeight}`
const brainName = (brain: Brain | null): string => (brain === null ? t.chat.noBrain : brain.kind === 'claude' ? t.chat.claude : brain.model)

// The realm's chat: what was said, what waits for a yes, and the box.
export const ChatPane = ({ chat, realm, onNewQuest, calling, onCalled, draft, onDraft, onOpenQuest, onOpenFile, onWeb, onProblem }: Props) => {
  const { load, answering } = chat
  const scroller = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)
  const size = useRef<string | null>(null)
  // Messages here before this page opened don't open their file again.
  const opened = useRef<Set<string> | null>(null)
  const view = load.status === 'ready' ? load.data : null
  const messages = view?.messages ?? []

  useEffect(() => {
    if (view === null) return
    const seen = opened.current ?? new Set(messages.map(message => message.id))
    for (const message of messages) {
      if (!seen.has(message.id) && message.open !== undefined) onOpenFile(message.open)
      seen.add(message.id)
    }
    opened.current = seen
  }, [view])
  // It follows the talk only while you're at its end, so reading back holds
  // still. An answer that comes whole and is taller than the box shows its
  // first line. One that was read as it was written stays at its end, and so
  // does one with a card, whose buttons are there.
  const wasWritten = useRef(false)
  useLayoutEffect(() => {
    const box = scroller.current
    const isWhole = answering === null && !wasWritten.current && messages.at(-1)?.from !== 'you' && messages.at(-1)?.card === undefined
    wasWritten.current = answering !== null && (wasWritten.current || answering.text !== '')
    if (box === null || !isAtEnd.current) return
    const last = box.querySelector('.chat-lines > li:last-child')
    if (isWhole && last !== null && last.clientHeight > box.clientHeight) box.scrollTop += last.getBoundingClientRect().top - box.getBoundingClientRect().top
    else box.scrollTop = box.scrollHeight
  }, [messages.length, answering?.text, answering?.doing, view])
  // A smaller window keeps the end in view when that is where you were.
  useEffect(() => {
    const box = scroller.current
    if (box === null || typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(() => {
      size.current = sizeOf(box)
      if (isAtEnd.current) box.scrollTop = box.scrollHeight
    })
    watch.observe(box)

    return () => watch.disconnect()
  }, [])

  const said = async (work: Promise<string | null>) => {
    const failed = await work
    if (failed !== null) onProblem(failed)
  }

  // The last answer that failed is asked for again with the same words.
  const asked = messages.findLast(message => message.from === 'you')?.text
  const again = messages.at(-1)?.isFailed === true && answering === null && asked !== undefined ? () => void said(chat.say(asked, null)) : null

  return (
    <section class="chat panel" aria-label={t.chat.title}>
      <header class="chat-head">
        <h2>{t.chat.title}</h2>
        {view !== null && (
          <label class="chat-brain">
            <span class="sr">{t.chat.brainLabel}</span>
            <select
              class="chip-select"
              value={brainKey(view.brain)}
              title={view.brain?.kind === 'claude' ? t.chat.claudeNote : view.brain === null ? t.chat.noBrainNote : t.chat.localTalkNote}
              onChange={event => void said(chat.pickBrain([...view.brains, view.brain].find(one => brainKey(one) === event.currentTarget.value) ?? null))}
            >
              <option value="none">{t.chat.noBrain}</option>
              {/* A picked model that Ollama doesn't list now stays shown, so the box never lies about who answers. */}
              {[...view.brains, ...(view.brain !== null && !view.brains.some(one => brainKey(one) === brainKey(view.brain)) ? [view.brain] : [])].map(one => (
                <option key={brainKey(one)} value={brainKey(one)}>{brainName(one)}</option>
              ))}
            </select>
          </label>
        )}
        {messages.length > 0 && <MenuButton label="⋯" ariaLabel={t.chat.more} choices={[{ key: 'clear', label: t.chat.clear, isDisabled: answering !== null, onPick: () => void said(chat.clear()) }]} />}
      </header>
      <div
        class="chat-scroll"
        ref={scroller}
        tabIndex={0}
        role="group"
        aria-label={t.chat.messages}
        onScroll={event => {
          const box = event.currentTarget
          // In a box of another size it was the browser that scrolled, not you.
          if (size.current !== null && size.current !== sizeOf(box)) return
          isAtEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_END_PX
        }}
      >
        {load.status === 'loading' && <Loading line={t.chat.loading} />}
        {load.status === 'failed' && <Failed message={load.message} onRetry={chat.retry} />}
        {view !== null && messages.length === 0 && (
          <div class="chat-empty">
            <HelperFace id="brewquest" mood="idle" size={96} />
            <h3>{t.chat.emptyTitle(realm)}</h3>
            <p>{t.chat.emptyLine}</p>
            <p class="chat-tries">
              {onNewQuest !== null && <button type="button" class="chip-btn" onClick={onNewQuest}>{t.chat.addQuest}</button>}
              {(onNewQuest === null ? t.chat.tries : t.chat.triesEmpty).map(words => <button key={words} type="button" class="chip-btn" onClick={() => void said(chat.say(words, null))}>{words}</button>)}
            </p>
          </div>
        )}
        {messages.length > 0 && (
          <ul class="chat-lines" aria-live="polite" aria-relevant="additions">
            {messages.map((message, i) => (
              <ChatLine key={message.id} message={message} isFollowing={message.from !== 'you' && messages[i - 1]?.from === message.from} brains={view?.brains ?? []} onDo={chat.doCard} onDrop={chat.dropCard} onUnfold={() => { isAtEnd.current = false }} onAgain={i === messages.length - 1 ? again : null} onOpenQuest={onOpenQuest} onOpenFile={onOpenFile} onWeb={onWeb} />
            ))}
          </ul>
        )}
        {answering !== null && (
          <div class="chat-line now">
            <span class="chat-face" aria-hidden="true"><HelperFace id={answering.from} mood={answering.text === '' ? 'thinking' : 'talking'} size={40} /></span>
            <div class="chat-say">
              <p class="chat-who"><b>{CHAT_NAMES[answering.from]}</b></p>
              {answering.text !== '' && <MarkdownText text={answering.text} onWeb={onWeb} />}
              <p class="chat-doing" role="status"><Spinner /> {t.chat.isDoing(answering.doing)}</p>
            </div>
          </div>
        )}
      </div>
      <ChatBox calling={calling === null ? null : { name: CHAT_NAMES[calling.helper], key: calling.key }} onCalled={onCalled} draft={draft} onDraft={onDraft} isAnswering={answering !== null} onSay={text => { isAtEnd.current = true; return chat.say(text, null) }} onStop={() => void said(chat.stop())} onProblem={onProblem} />
    </section>
  )
}
