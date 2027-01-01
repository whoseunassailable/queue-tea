import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import type { Brain, ChatMessage, QuestLine, StartOn } from '../../../../../shared/chat'
import { clockTime } from '../../../../core/domain/clock'
import { MarkdownText } from '../../../../core/widgets/markdown_text'
import { t } from '../../../../l10n/en'
import { HelperFace } from '../../../realm/presentation/widgets/helper_face'
import { CHAT_NAMES } from '../../domain/chat_people'
import { ChatCardView } from './chat_card'
import { WorkDone } from './chat_work'

type Props = {
  message: ChatMessage
  // The one before it is from the same helper, so its face isn't drawn again.
  isFollowing: boolean
  brains: readonly Brain[]
  onDo: (card: string, on: StartOn) => Promise<string | null>
  onDrop: (card: string) => Promise<string | null>
  // What a start would run on, picked on its card and not pressed yet.
  onPick: (card: string, on: StartOn) => void
  // The rest of a long list was asked for.
  onUnfold: () => void
  // Asks once more what wasn't answered; null when there is nothing to ask.
  onAgain: (() => void) | null
  // Takes up work that ended early; null when it can't or needn't.
  onGoOn: (() => void) | null
  onOpenQuest: (id: string) => void
  // folder is where the file lies, when that isn't the realm's own.
  onOpenFile: (path: string, folder: string | null) => void
  onWeb: (url: string) => void
}

const FEW = 8
// Over a card that waits for a yes, so its buttons are in view.
const FEW_WITH_CARD = 3

// The quests an answer is about. A long list is folded, unless only one more
// would be hidden.
const QuestList = ({ quests, few, onUnfold, onOpenQuest }: { quests: readonly QuestLine[]; few: number; onUnfold: () => void; onOpenQuest: (id: string) => void }) => {
  const [isWhole, setIsWhole] = useState(quests.length <= few + 1)
  const list = useRef<HTMLUListElement>(null)
  const wasFolded = useRef(!isWhole)
  // The button is gone once pressed, so the first quest it brought takes over.
  useLayoutEffect(() => {
    if (isWhole && wasFolded.current) list.current?.querySelectorAll('button')[few]?.focus({ preventScroll: true })
    wasFolded.current = !isWhole
  }, [isWhole])

  return (
    <>
      <ul class="chat-quests" ref={list}>
        {(isWhole ? quests : quests.slice(0, few)).map(quest => (
          <li key={quest.id}>
            <span class={`chat-mark ${quest.state}`} aria-hidden="true" />
            <button type="button" class="chat-quest" onClick={() => onOpenQuest(quest.id)}>
              {quest.title}
              {quest.note !== null && <small>{quest.note}</small>}
            </button>
            <span class={`chat-state ${quest.state}`}>{t.chat.states[quest.state]}</span>
          </li>
        ))}
      </ul>
      {!isWhole && (
        <button type="button" class="chip-btn chat-more" onClick={() => { onUnfold(); setIsWhole(true) }}>{t.chat.showMore(quests.length - few)}</button>
      )}
    </>
  )
}

export const ChatLine = ({ message, isFollowing, brains, onDo, onDrop, onPick, onUnfold, onAgain, onGoOn, onOpenQuest, onOpenFile, onWeb }: Props) => {
  const { from, text, files, card, job } = message
  // The card names what it would start: the list is for the rest.
  const named = card?.action.kind === 'start' ? card.action.questIds : []
  const quests = message.quests?.filter(quest => !named.includes(quest.id))
  if (from === 'you') {
    return (
      <li class="chat-line you">
        <span class="sr">{t.chat.you}</span>
        <div class="chat-say"><p class="chat-typed">{text}</p></div>
      </li>
    )
  }

  return (
    <li class={isFollowing ? 'chat-line following' : 'chat-line'}>
      <span class="chat-face" aria-hidden="true">{!isFollowing && <HelperFace id={from} mood="idle" size={40} />}</span>
      <div class="chat-say">
        <p class={isFollowing ? 'sr' : 'chat-who'}>
          <b>{CHAT_NAMES[from]}</b> <time dateTime={new Date(message.at).toISOString()}>{clockTime(message.at)}</time>
          {message.by !== undefined && <span class="chat-by" title={t.chat.byTitle(message.by)}>{message.by}</span>}
        </p>
        {text !== '' && <MarkdownText text={text} onWeb={onWeb} onLink={path => onOpenFile(path, job?.folder ?? null)} />}
        {card !== undefined && quests !== undefined && quests.length > 0 && <p class="chat-rest">{t.chat.notInCard}</p>}
        {quests !== undefined && quests.length > 0 && (
          <QuestList quests={quests} few={card === undefined ? FEW : FEW_WITH_CARD} onUnfold={onUnfold} onOpenQuest={onOpenQuest} />
        )}
        {/* Last, so its buttons are in view at the end of the talk. */}
        {card !== undefined && <ChatCardView card={card} brains={brains} onDo={on => onDo(card.id, on)} onDrop={() => onDrop(card.id)} onPick={on => onPick(card.id, on)} />}
        {files !== undefined && files.length > 0 && (
          <p class="chat-files">
            {files.map(path => <button key={path} type="button" class="chip-btn" title={path} onClick={() => onOpenFile(path, null)}>{path.slice(path.lastIndexOf('/') + 1)}</button>)}
          </p>
        )}
        {onAgain !== null && <button type="button" class="chip-btn chat-more" onClick={onAgain}>{t.chat.again}</button>}
        {job !== undefined && <WorkDone job={job} onOpen={path => onOpenFile(path, job.folder)} />}
        {onGoOn !== null && <button type="button" class="chip-btn chat-more" onClick={onGoOn}>{job?.canGoOn === true ? t.chat.goOn : t.chat.again}</button>}
      </div>
    </li>
  )
}
