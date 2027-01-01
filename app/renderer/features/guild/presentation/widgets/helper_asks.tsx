import { useId, useRef, useState } from 'preact/hooks'

import type { HelperAnswer, HelperAsk, HelperQuestion } from '../../../../../shared/engine_api'
import { t } from '../../../../l10n/en'
import './helper_asks.css'

type Answer = (asked: string, answer: HelperAnswer) => Promise<string | null>
type Props = {
  name: string
  asks: readonly HelperAsk[]
  // There is a box under it, whose words answer a single question too.
  canType: boolean
  // The reason it wasn't taken, or null once it was.
  onAnswer: Answer
}

// A press meant for one thing never lands on what takes its place.
const SETTLE_MS = 600

const isOnlyBackground = (also: string): boolean => /^\{\s*"run_in_background":\s*true\s*\}$/.test(also)

const Permission = ({ ask, isSending, onAnswer }: { ask: Extract<HelperAsk, { kind: 'permission' }>; isSending: boolean; onAnswer: (answer: HelperAnswer) => void }) => (
  <>
    <p class="hask-wants">{t.guild.wants(ask.tool)}</p>
    <pre class="hask-what" tabIndex={0}>{ask.what}</pre>
    {ask.also !== null && (isOnlyBackground(ask.also) ? <p class="hask-why">{t.guild.inBackground}</p> : (
      <>
        <p class="hask-wants">{t.guild.alongWith}</p>
        <pre class="hask-also" tabIndex={0}>{ask.also}</pre>
      </>
    ))}
    {ask.why !== null && <p class="hask-why"><span>{t.guild.itSays}</span> <span>{ask.why}</span></p>}
    {ask.detail !== null && (
      <details class="hask-detail">
        <summary>{t.guild.wouldWrite}</summary>
        <pre tabIndex={0}>{ask.detail}</pre>
      </details>
    )}
    {ask.isCut && <p class="field-error">{t.guild.tooLongToAllow}</p>}
    <div class="hask-actions">
      <button type="button" class="btn" disabled={isSending || ask.isCut} onClick={() => onAnswer({ kind: 'allow' })}>{t.guild.allow}</button>
      <button type="button" class="btn" disabled={isSending} onClick={() => onAnswer({ kind: 'deny' })}>{t.guild.deny}</button>
    </div>
  </>
)

// One question with a few choices: pressing one answers it.
const Choices = ({ question, isSending, onAnswer }: { question: HelperQuestion; isSending: boolean; onAnswer: (answer: HelperAnswer) => void }) => (
  <>
    <p class="hask-question">{question.question}</p>
    <div class="hask-choices">
      {question.options.map(option => (
        <button key={option.label} type="button" class="hask-choice" disabled={isSending} onClick={() => onAnswer({ kind: 'said', answers: [option.label] })}>
          <b>{option.label}</b>
          {option.description !== '' && <small>{option.description}</small>}
        </button>
      ))}
    </div>
    <p class="hint">{question.options.length === 0 ? t.guild.typeBelow : t.guild.orType}</p>
  </>
)

// Several questions, or one with several answers: sent together.
const Form = ({ questions, isSending, onAnswer }: { questions: readonly HelperQuestion[]; isSending: boolean; onAnswer: (answer: HelperAnswer) => void }) => {
  const id = useId()
  const [picked, setPicked] = useState<string[][]>(() => questions.map(() => []))
  const [own, setOwn] = useState<string[]>(() => questions.map(() => ''))
  const put = <T,>(list: T[], at: number, value: T): T[] => list.map((one, i) => (i === at ? value : one))
  const answers = questions.map((question, i) => {
    const words = own[i]?.trim() ?? ''

    return (question.isMany ? [...(picked[i] ?? []), ...(words === '' ? [] : [words])] : words === '' ? (picked[i] ?? []) : [words]).join(', ')
  })

  return (
    <form onSubmit={event => { event.preventDefault(); if (!answers.includes('')) onAnswer({ kind: 'said', answers }) }}>
      {questions.map((question, i) => (
        <fieldset key={i} class="hask-set">
          <legend>{question.question}</legend>
          {question.options.map(option => {
            const isOn = picked[i]?.includes(option.label) === true
            const turn = () => setPicked(was => put(was, i, question.isMany ? (isOn ? (was[i] ?? []).filter(one => one !== option.label) : [...(was[i] ?? []), option.label]) : [option.label]))

            return (
              <label key={option.label}>
                <input type={question.isMany ? 'checkbox' : 'radio'} name={`${id}-${i}`} checked={isOn} onChange={turn} />
                <span>{option.label}{option.description !== '' && <small>{option.description}</small>}</span>
              </label>
            )
          })}
          <input type="text" class="hask-own" value={own[i]} placeholder={t.guild.ownAnswer} aria-label={`${t.guild.ownAnswer}: ${question.question}`} onInput={event => { const words = event.currentTarget.value; setOwn(was => put(was, i, words)) }} />
        </fieldset>
      ))}
      <div class="hask-actions"><button type="submit" class="btn primary" disabled={isSending || answers.includes('')}>{t.guild.answer}</button></div>
    </form>
  )
}

// What a helper at work wants to know before it goes on. A permission shows
// all of what it would do, and only its own buttons answer it.
export const HelperAsks = ({ name, asks, canType, onAnswer }: Props) => {
  const [sending, setSending] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // Since when this one stands here. It can take another's place by itself.
  const since = useRef<{ id: string | null; at: number }>({ id: null, at: 0 })
  const ask = asks[0]
  if (since.current.id !== (ask?.id ?? null)) since.current = { id: ask?.id ?? null, at: Date.now() }
  if (ask === undefined) return null
  const answer = async (given: HelperAnswer) => {
    if (sending !== null || Date.now() - since.current.at < SETTLE_MS) return
    setSending(ask.id)
    setProblem(await onAnswer(ask.id, given))
    setSending(null)
  }
  const isSending = sending !== null
  const only = ask.kind === 'question' && ask.questions.length === 1 ? ask.questions[0] : undefined
  const title = ask.kind === 'permission' ? t.guild.asksLeave(name) : t.guild.asksYou(name)

  return (
    <div class="hask" role="group" aria-label={title} key={ask.id}>
      <p class="hask-title"><b>{title}</b>{asks.length > 1 && <small>{t.guild.moreAsks(asks.length - 1)}</small>}</p>
      {ask.kind === 'permission' ? <Permission ask={ask} isSending={isSending} onAnswer={given => void answer(given)} />
        : canType && asks.length === 1 && only !== undefined && !only.isMany ? <Choices question={only} isSending={isSending} onAnswer={given => void answer(given)} />
          : <Form questions={ask.questions} isSending={isSending} onAnswer={given => void answer(given)} />}
      {problem !== null && <p class="field-error" role="alert">{problem}</p>}
    </div>
  )
}
