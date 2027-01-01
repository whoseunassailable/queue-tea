import type { ComponentChildren } from 'preact'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { CHAT_CHARS } from '../../../../../shared/chat'
import { t } from '../../../../l10n/en'
import { PEOPLE } from '../../domain/chat_people'
import { mentionAt, mentionsFor, withMention } from '../../domain/mentions'

type Props = {
  // A helper picked at the side is named first, ahead of what is typed already.
  calling: { name: string; key: number } | null
  onCalled: () => void
  // Words to go on from, put in an empty box, and what to write after them.
  filling: { words: string; hint: string | null; key: number } | null
  // What was typed and not sent, kept while you look elsewhere.
  draft: string
  // onlyOver: these words, and only while the draft is still those.
  onDraft: (text: string, onlyOver?: string) => void
  isAnswering: boolean
  // Who hears these words, and what that means. onOff gives them to BrewQuest
  // instead; null where they name somebody, or it hears them already.
  hearerOf: (text: string) => { name: string; note: string | null; onOff: (() => void) | null }
  placeholder: (text: string) => string
  // Who answers, at the end of the line that says who hears.
  picker: ComponentChildren
  // The first words of a new message.
  onBegin: () => void
  onSay: (text: string) => Promise<string | null>
  onStop: () => void
  // Why words weren't taken, once this box is gone.
  onProblem: (message: string) => void
}

// Where you type to the realm's helpers. Enter sends, Shift+Enter starts a new
// line, @ lists the helpers.
export const ChatBox = ({ calling, onCalled, filling, draft, onDraft, isAnswering, hearerOf, placeholder, picker, onBegin, onSay, onStop, onProblem }: Props) => {
  const [text, setText] = useState(draft)
  const [caret, setCaret] = useState(0)
  const [at, setAt] = useState(0)
  // The @ whose list was closed with Esc.
  const [hushed, setHushed] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [isSending, setSending] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const isHere = useRef(true)
  useEffect(() => () => { isHere.current = false }, [])
  const listId = useId()
  const mention = mentionAt(text, caret)
  const fitting = mention === null || mention.from === hushed ? [] : mentionsFor(mention.typed, PEOPLE)
  const picked = Math.min(at, fitting.length - 1)

  // Into the box itself and not only its state, so a key pressed before the next
  // drawing lands behind the words and not in the middle of them.
  const write = (next: string, to: number) => {
    const area = box.current
    if (area === null) return
    area.value = next
    area.focus()
    area.setSelectionRange(to, to)
    setText(next)
    setCaret(to)
  }
  useEffect(() => onDraft(text), [text])
  useLayoutEffect(() => {
    if (calling === null) return
    const typed = box.current?.value ?? ''
    const before = PEOPLE.find(one => typed.startsWith(`@${one.name} `))
    const next = `@${calling.name} ${before === undefined ? typed : typed.slice(before.name.length + 2)}`
    write(next, next.length)
    onCalled()
  }, [calling?.key])

  useLayoutEffect(() => {
    if (filling === null) return
    const typed = box.current?.value ?? ''
    const next = typed.trim() === '' ? filling.words : typed
    write(next, next.length)
  }, [filling?.key])
  const hasBegun = useRef(false)

  const put = (name: string) => {
    if (mention === null) return
    const next = withMention(text, mention, name)
    write(next.text, next.caret)
    setAt(0)
  }
  const send = async () => {
    if (isSending) return
    if (text.trim() === '') {
      box.current?.focus()

      return
    }
    if (text.length > CHAT_CHARS) {
      setProblem(t.chat.tooLong(CHAT_CHARS))

      return
    }
    const sent = text
    setSending(true)
    setText('')
    hasBegun.current = false
    const failed = await onSay(sent)
    if (!isHere.current) {
      if (failed === null) return
      onDraft(sent, '')
      onProblem(failed)

      return
    }
    setSending(false)
    setProblem(failed)
    // What wasn't taken comes back to the box, unless new words are in it.
    if (failed !== null) setText(now => (now === '' ? sent : now))
  }
  const read = () => {
    const area = box.current
    if (area === null) return
    setText(area.value)
    setCaret(area.selectionStart)
    if (!hasBegun.current && area.value.trim() !== '') {
      hasBegun.current = true
      onBegin()
    }
  }

  const to = hearerOf(text)

  return (
    <form class="chat-box" onSubmit={event => { event.preventDefault(); void send() }} noValidate>
      {fitting.length > 0 && (
        <ul class="chat-mentions" role="listbox" id={listId} aria-label={t.chat.helpers}>
          {fitting.map((one, i) => (
            <li key={one.id} id={`${listId}-${one.id}`} role="option" aria-selected={i === picked} class={i === picked ? 'on' : undefined} onPointerDown={event => { event.preventDefault(); put(one.name) }}>
              {one.name}
            </li>
          ))}
        </ul>
      )}
      <p class="chat-to">
        <span class="chat-to-chip"><b>{t.chat.to(to.name)}</b>{to.onOff !== null && <button type="button" class="fl-close" aria-label={t.chat.toBrew} title={t.chat.toBrew} onClick={() => { to.onOff?.(); box.current?.focus() }}>×</button>}</span>
        {to.note === null ? picker : <span>{to.note}</span>}
      </p>
      <textarea
        ref={box}
        rows={1}
        value={text}
        placeholder={filling?.hint ?? placeholder(text)}
        aria-label={t.chat.boxLabel}
        aria-autocomplete="list"
        aria-controls={fitting.length > 0 ? listId : undefined}
        aria-activedescendant={fitting.length > 0 ? `${listId}-${fitting[picked]?.id}` : undefined}
        aria-invalid={problem !== null}
        onInput={() => { read(); setHushed(null); setProblem(null) }}
        onSelect={read}
        onKeyDown={event => {
          if (event.isComposing) return
          if (fitting.length > 0) {
            const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
            if (step !== 0) {
              event.preventDefault()
              setAt((picked + step + fitting.length) % fitting.length)

              return
            }
            if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
              event.preventDefault()
              const one = fitting[picked]
              if (one !== undefined) put(one.name)

              return
            }
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setHushed(mention?.from ?? null)

              return
            }
          }
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void send()
          }
        }}
      />
      {isAnswering && <button type="button" class="btn" onClick={onStop}>{t.chat.stop}</button>}
      <button type="submit" class={text.trim() === '' ? 'btn' : 'btn primary'} disabled={isSending}>{t.chat.send}</button>
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
    </form>
  )
}
