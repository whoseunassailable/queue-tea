import { useEffect, useId, useRef, useState } from 'preact/hooks'

import { brainKey } from '../../../../../shared/chat'
import type { Brain, CloudBrain, Minds } from '../../../../../shared/chat'
import { useDismiss } from '../../../../core/widgets/dismiss'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { brainName } from '../../domain/brain_names'

type Props = {
  brains: readonly Brain[]
  brain: Brain | null
  isOpen: boolean
  onOpen: (isOpen: boolean) => void
  // null when it couldn't be checked: then any of them can be tried.
  onCheck: () => Promise<Minds | null>
  onPick: (brain: Brain | null) => void
  onCopy: (text: string) => void
  onWeb: (url: string) => void
}
type Fix = { label: string; isKept?: boolean; onPress: () => void }
type Row = { brain: Brain | null; name: string; line: string; raw?: string; isOut?: boolean; fix?: Fix }

const CLOUDS: readonly CloudBrain[] = ['claude', 'chatgpt']

// Who answers in the chat, over the box. Before you pick one it says where your
// words go, and why one can't answer now.
export const BrainPicker = ({ brains, brain, isOpen, onOpen, onCheck, onPick, onCopy, onWeb }: Props) => {
  // undefined: not known yet.
  const [minds, setMinds] = useState<Minds | null | undefined>(undefined)
  const box = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const isHere = useRef(true)
  const headId = useId()
  useEffect(() => () => { isHere.current = false }, [])
  const check = async () => {
    setMinds(undefined)
    const found = await onCheck()
    if (isHere.current) setMinds(found)
  }
  const itemsOf = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
  useEffect(() => {
    if (!isOpen) return
    void check()
    const items = itemsOf()
    ;(items.find(item => item.getAttribute('aria-checked') === 'true') ?? items[0])?.focus()
  }, [isOpen])
  const close = () => {
    onOpen(false)
    button.current?.focus()
  }
  useDismiss(isOpen, box, () => onOpen(false), () => button.current?.focus())

  const cloudRow = (kind: CloudBrain): Row => {
    const words = t.chat.minds[kind]
    const state = minds?.[kind]
    const row: Row = { brain: { kind }, name: brainName({ kind }), line: words.line }
    if (state === 'missing') return { ...row, isOut: true, line: words.missing, fix: { label: t.chat.minds.howTo, onPress: () => onWeb(words.install) } }

    return state === 'signedOut' ? { ...row, isOut: true, line: words.signedOut, fix: { label: t.chat.minds.copy, onPress: () => onCopy(words.login) } } : row
  }
  const models = [...brains, ...(brain !== null && !brains.some(one => brainKey(one) === brainKey(brain)) ? [brain] : [])].flatMap((one): Row[] => (one.kind === 'local' ? [{ brain: one, name: brainName(one), line: '', raw: one.model }] : []))
  const again: Fix = { label: t.chat.minds.again, isKept: true, onPress: () => void check() }
  const { local } = t.chat.minds
  const wrong = minds == null || minds.local === 'ready' ? null : { stopped: { line: local.stopped, fix: again }, missing: { line: local.missing, fix: { label: local.get, onPress: () => onWeb(local.install) } }, empty: { line: local.empty, fix: { label: t.chat.minds.copy, onPress: () => onCopy(local.pull) } } }[minds.local]

  const drawFix = (fix: Fix) => <button type="button" role="menuitem" class="chip-btn" tabIndex={-1} onClick={() => { fix.onPress(); if (fix.isKept !== true) close() }}>{fix.label}</button>
  const draw = ({ brain: one, name, line, raw, isOut = false, fix }: Row) => {
    const isOn = brainKey(one) === brainKey(brain)

    return (
      <div key={brainKey(one)} role="none" class={isOut ? 'mind out' : 'mind'}>
        <button type="button" role="menuitemradio" aria-checked={isOn} aria-disabled={isOut ? 'true' : undefined} tabIndex={-1} title={raw} onClick={() => { if (isOut) return; if (!isOn) onPick(one); close() }}>
          <b>{name}</b>{isOn && <span class="mind-on" aria-hidden="true">✓</span>}
          {line !== '' && <small>{line}</small>}
        </button>
        {fix !== undefined && drawFix(fix)}
      </div>
    )
  }

  return (
    <span class="minds" ref={box}>
      <button type="button" ref={button} class="minds-btn" aria-haspopup="menu" aria-expanded={isOpen ? 'true' : 'false'} onClick={() => onOpen(!isOpen)}>
        {brain === null ? t.chat.minds.nobody : <><span class="minds-by">{t.chat.minds.by}</span>{' '}{brainName(brain)}</>}<span aria-hidden="true"> ▾</span>
      </button>
      {isOpen && (
        <div
          class="minds-menu" role="menu" aria-label={t.chat.minds.title} ref={menu}
          onKeyDown={event => {
            event.stopPropagation()
            if (event.key === 'Escape' || event.key === 'Tab') {
              event.preventDefault()
              close()

              return
            }
            const items = itemsOf()
            const at = items.indexOf(document.activeElement as HTMLElement)
            const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key]
            if (to === undefined) return
            event.preventDefault()
            items[(to + items.length) % items.length]?.focus()
          }}
        >
          <div role="group" aria-labelledby={`${headId}-far`}>
            <p class="minds-head" id={`${headId}-far`}>{t.chat.minds.account}{minds === undefined && <span role="status"><Spinner /> {t.chat.minds.checking}</span>}</p>
            {CLOUDS.map(kind => draw(cloudRow(kind)))}
          </div>
          <div role="group" aria-labelledby={`${headId}-near`}>
            <p class="minds-head" id={`${headId}-near`}>{t.chat.minds.here} <small>{t.chat.minds.hereLine}</small></p>
            {models.map(draw)}
            {wrong !== null && <div role="none" class="mind out"><p>{wrong.line}</p>{drawFix(wrong.fix)}</div>}
          </div>
          <div class="minds-last" role="none">{draw({ brain: null, name: t.chat.minds.none, line: t.chat.minds.noneLine })}</div>
        </div>
      )}
    </span>
  )
}
