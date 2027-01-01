import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import type { ChatHelper, Looking, StartOn } from '../../../../../shared/chat'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { MenuButton } from '../../../../core/widgets/menu_button'
import { Failed, Loading, Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import type { HelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { HelperFace } from '../../../realm/presentation/widgets/helper_face'
import { CHAT_NAMES } from '../../domain/chat_people'
import { jobsHere, namedFirst, whoHears } from '../../domain/who_hears'
import type { Chat } from '../state_management/use_chat'
import { BrainPicker } from './brain_picker'
import { ChatBox } from './chat_box'
import { ChatLine } from './chat_line'
import { ChatWork } from './chat_work'
import '../chat.css'

type Props = {
  chat: Chat
  jobs: HelperJobs
  realm: { key: string; name: string }
  // What is open beside the chat, so "this file" means something.
  looking: Looking
  // Adds the first quest; null once the realm has any.
  onNewQuest: (() => void) | null
  // A helper picked at the side: the box starts with its name.
  calling: { helper: ChatHelper; key: number } | null
  onCalled: () => void
  draft: string
  onDraft: (text: string, onlyOver?: string) => void
  onOpenQuest: (id: string) => void
  // folder is where the file lies, when that isn't the realm's own.
  onOpenFile: (path: string, folder: string | null) => void
  onOpenNote: (id: string) => void
  onCopy: (text: string) => void
  // The title of the quest in hand, when there is one.
  inHand: string | null
  onWeb: (url: string) => void
  onProblem: (message: string) => void
}

const NEAR_END_PX = 80
const sizeOf = (box: HTMLElement): string => `${box.offsetWidth} ${box.offsetHeight}`

// The realm's chat: what was said, what waits for a yes, and the box.
export const ChatPane = ({ chat, jobs, realm, looking, onNewQuest, calling, onCalled, draft, onDraft, onOpenQuest, onOpenFile, onOpenNote, onCopy, inHand, onWeb, onProblem }: Props) => {
  const { load, answering } = chat
  const scroller = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)
  const top = useRef(0)
  const size = useRef<string | null>(null)
  // Messages here before this page opened don't open their file again.
  const opened = useRef<Set<string> | null>(null)
  const view = load.status === 'ready' ? load.data : null
  const messages = view?.messages ?? []
  const work = jobsHere(jobs.jobs, realm.key)
  // Changes whenever what is drawn of them does.
  const working = work.map(job => `${job.helper} ${job.steps} ${job.said?.length ?? 0} ${job.asks.map(ask => ask.id).join(' ')}`).join('|')
  // What a waiting card would start its quests on, for a yes that is typed.
  const picked = useRef(new Map<string, StartOn>())
  // The turn after which the words went back to BrewQuest.
  const [off, setOff] = useState<string | null>(null)
  const [isPicking, setPicking] = useState(false)
  const [filling, setFilling] = useState<{ words: string; hint: string | null; key: number } | null>(null)
  const fill = (words: string, hint: string | null = null) => setFilling({ words, hint, key: Date.now() })

  useEffect(() => {
    if (view === null) return
    const seen = opened.current ?? new Set(messages.map(message => message.id))
    for (const message of messages) {
      if (!seen.has(message.id) && message.open !== undefined) onOpenFile(message.open, null)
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
    if (isWhole && last !== null && last.clientHeight > box.clientHeight) {
      isAtEnd.current = false
      box.scrollTop += last.getBoundingClientRect().top - box.getBoundingClientRect().top
    } else box.scrollTop = box.scrollHeight
  }, [messages.length, answering?.text, answering?.doing, view, working])
  // A smaller window keeps the end in view when that is where you were, and so
  // does a card or a picture that grows after it was drawn.
  useEffect(() => {
    const box = scroller.current
    if (box === null || typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(() => {
      size.current = sizeOf(box)
      if (isAtEnd.current) box.scrollTop = box.scrollHeight
    })
    watch.observe(box)
    if (inside.current !== null) watch.observe(inside.current)

    return () => watch.disconnect()
  }, [])

  const said = async (work: Promise<string | null>) => {
    const failed = await work
    if (failed !== null) onProblem(failed)
  }

  const hears = whoHears(messages, work)
  const isOff = hears !== null && off === hears.turn
  const noteOf = (helper: ChatHelper): string | null => {
    const job = work.find(one => one.helper === helper)
    if (job === undefined) return view?.resting.includes(helper) === true ? t.chat.toResting : null
    const [ask, ...more] = job.asks
    if (ask === undefined) return t.chat.toWorking

    return ask.kind === 'permission' ? t.chat.toAsking.leave : more.length === 0 && ask.questions.length === 1 ? t.chat.toAsking.answers : t.chat.toAsking.form
  }
  const next = hears === null || isOff ? 'brewquest' : hears.helper
  // Who hears what stands in the box: the one it names, or the one whose turn it is.
  const hearerOf = (text: string) => {
    const named = namedFirst(text)
    const helper = named ?? next

    return { name: CHAT_NAMES[helper], note: noteOf(helper), onOff: named === null && hears !== null && helper !== 'brewquest' ? () => setOff(hears.turn) : null }
  }
  const [below, setBelow] = useState(false)
  const loud = work.find(job => job.asks.length > 0) ?? work[0]
  // What the empty box is for: who hears it, and how.
  const hintOf = (text: string): string => {
    const helper = namedFirst(text) ?? next
    if (helper === 'brewquest') return view !== null && view.brain === null ? t.chat.placeholderPlain : t.chat.placeholder
    const asks = work.find(one => one.helper === helper)?.asks ?? []
    const [ask, ...more] = asks
    const name = CHAT_NAMES[helper]
    if (ask === undefined) return t.chat.hints.write(name)

    return ask.kind !== 'permission' && more.length === 0 && ask.questions.length === 1 ? t.chat.hints.answer(name) : t.chat.hints.later(name)
  }
  const say = (text: string): Promise<string | null> => {
    isAtEnd.current = true
    setFilling(null)
    const card = messages.findLast(message => message.card?.state === 'waiting')?.card
    const on = card === undefined ? undefined : picked.current.get(card.id)

    return chat.say(text, isOff ? 'brewquest' : next === 'brewquest' ? null : next, { looking, card: card?.id ?? null, ...(on === undefined ? {} : { on }) })
  }
  // A model wrote these words, so they are sent as an answer and never as a yes.
  const choose = (words: string): Promise<string | null> => {
    isAtEnd.current = true

    return chat.say(words, null, { looking, card: null, isChoice: true })
  }
  // Work that ended early is taken up where it stopped, or given again if it
  // never got a session. Only from a helper's last words.
  const goOnOf = (i: number): (() => void) | null => {
    const message = messages[i]
    const { job } = message ?? {}
    if (message === undefined || job === undefined || message.from === 'you' || job.status === 'done' || messages.slice(i + 1).some(one => one.from === message.from) || work.some(one => one.helper === message.from)) return null
    const helper = message.from
    if (job.canGoOn) return view?.resting.includes(helper) === true ? () => void said(chat.say(t.chat.goOnWords, helper)) : null

    return helper === 'brewquest' || helper === 'tea-ch' ? null : () => void said(jobs.send(realm.key, helper, job.order))
  }

  // The last answer that failed is asked for again with the same words.
  const asked = messages.findLast(message => message.from === 'you')?.text
  const again = messages.at(-1)?.isFailed === true && answering === null && asked !== undefined ? () => void said(chat.say(asked, null)) : null

  // What to begin with: only what works with who is there to answer.
  const asks = (words: string, label = words) => ({ label, onPress: () => void said(chat.say(words, null)) })
  const { tries: words } = t.chat
  const add = onNewQuest === null ? [] : [{ label: t.chat.addQuest, onPress: onNewQuest }]
  const tries = view?.brain == null
    ? [{ label: words.pick, onPress: () => setPicking(true) }, ...add, ...(onNewQuest === null ? [asks(words.canStart)] : []), asks(words.canYou)]
    : onNewQuest !== null
      ? [{ label: words.firstGoal, onPress: () => fill(words.iWant) }, ...add, asks(words.look), asks(words.canYou)]
      : [inHand === null ? { label: words.plan, onPress: () => fill(words.iWant) } : asks(words.whereIs(inHand), words.goOnWith(inHand)), asks(words.next), asks(words.catchUp), { label: words.idea, onPress: () => fill(words.note) }]

  return (
    <section class="chat panel" aria-label={t.chat.title}>
      <header class="chat-head">
        <h2>{t.chat.title}</h2>
        {messages.length > 0 && <MenuButton label="⋯" ariaLabel={t.chat.more} choices={[{ key: 'clear', label: t.chat.clear, isDisabled: answering !== null, onPick: () => void said(chat.clear()) }]} />}
      </header>
      <div
        class="chat-scroll"
        ref={scroller}
        tabIndex={0}
        role="group"
        aria-label={t.chat.messages}
        // What you unfold stays where you pressed.
        onClickCapture={event => { if (event.target instanceof Element && event.target.closest('summary') !== null) isAtEnd.current = false }}
        onScroll={event => {
          const box = event.currentTarget
          // In a box of another size it was the browser that scrolled, not you.
          if (size.current !== null && size.current !== sizeOf(box)) return
          // Only going up leaves the end: what grows below also moves it away.
          const isUp = box.scrollTop < top.current
          top.current = box.scrollTop
          if (box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_END_PX) isAtEnd.current = true
          else if (isUp) isAtEnd.current = false
          setBelow(!isAtEnd.current)
        }}
      >
        <div class="chat-inside" ref={inside}>
          {load.status === 'loading' && <Loading line={t.chat.loading} />}
          {load.status === 'failed' && <Failed message={load.message} onRetry={chat.retry} />}
          {view !== null && messages.length === 0 && work.length === 0 && (
            <div class="chat-empty">
              <HelperFace id="brewquest" mood="idle" size={72} />
              <h3>{t.chat.emptyTitle(realm.name)}</h3>
              <p>{view.brain === null ? t.chat.emptyPlain : t.chat.emptyLine}</p>
              <p class="chat-tries">
                {tries.map(({ label, onPress }) => <button key={label} type="button" class="chip-btn" onClick={onPress}>{label}</button>)}
              </p>
            </div>
          )}
          {messages.length > 0 && (
            <ul class="chat-lines" aria-live="polite" aria-relevant="additions">
              {messages.map((message, i) => (
                <ChatLine key={message.id} message={message} isFollowing={message.from !== 'you' && messages[i - 1]?.from === message.from} onOpenNote={onOpenNote} onChange={() => fill('', t.chat.different)} onChoose={i === messages.length - 1 ? choose : null} chosen={messages[i + 1]?.from === 'you' ? (messages[i + 1]?.text ?? null) : null} brains={view?.brains ?? []} onDo={chat.doCard} onDrop={chat.dropCard} onPick={(card, on) => picked.current.set(card, on)} onGoOn={goOnOf(i)} onUnfold={() => { isAtEnd.current = false }} onAgain={i === messages.length - 1 ? again : null} onOpenQuest={onOpenQuest} onOpenFile={onOpenFile} onWeb={onWeb} />
              ))}
            </ul>
          )}
          {answering !== null && (
            <div class="chat-line now">
              <span class="chat-face" aria-hidden="true"><HelperFace id={answering.from} mood={answering.text === '' ? 'thinking' : 'talking'} size={40} /></span>
              <div class="chat-say">
                <p class="chat-who"><b>{CHAT_NAMES[answering.from]}</b></p>
                {answering.text !== '' && <MarkdownText text={answering.text} isWriting onWeb={onWeb} />}
                <p class="chat-doing" role="status"><Spinner /> {t.chat.isDoing(answering.doing)}</p>
              </div>
            </div>
          )}
          {work.map(job => <ChatWork key={job.helper} job={job} onAnswer={(asked, answer) => jobs.reply(job.helper, asked, answer)} onStop={() => void said(jobs.stop(job.helper))} onOpen={path => onOpenFile(path, job.folder)} onWeb={onWeb} />)}
          {view !== null && view.waiting.length > 0 && (
            <ul class="chat-lines">
              {view.waiting.map(one => (
                <li key={one.id} class="chat-line you waiting">
                  <div class="chat-say">
                    <p class="chat-typed">{one.text}</p>
                    <p class="chat-doing"><span>{t.chat.waits}</span> <button type="button" class="chip-btn" aria-label={t.chat.takeBackNamed(one.text)} onClick={() => void said(chat.takeBack(one.id))}>{t.chat.takeBack}</button></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {below && loud !== undefined && (
        <p class="chat-below"><button type="button" class="chip-btn" onClick={() => { if (scroller.current !== null) scroller.current.scrollTop = scroller.current.scrollHeight }}>{t.chat.below(CHAT_NAMES[loud.helper], loud.asks.length > 0)}</button></p>
      )}
      <ChatBox calling={calling === null ? null : { name: CHAT_NAMES[calling.helper], key: calling.key }} onCalled={onCalled} filling={filling} draft={draft} onDraft={onDraft} isAnswering={answering !== null} hearerOf={hearerOf} placeholder={hintOf} onBegin={chat.warm} picker={view !== null && <BrainPicker brains={view.brains} brain={view.brain} isOpen={isPicking} onOpen={setPicking} onCheck={chat.checkMinds} onPick={brain => void said(chat.pickBrain(brain))} onCopy={onCopy} onWeb={onWeb} />} onSay={say} onStop={() => void said(chat.stop())} onProblem={onProblem} />
    </section>
  )
}
