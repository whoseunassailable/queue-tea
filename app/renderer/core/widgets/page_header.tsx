import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import { HEADER_STAYS_UP_TO } from '../constants/constants'

type Back = { href: string; label: string }

type Props = {
  title: string
  // A short line beside the title: the realm, a count, a version.
  meta?: ComponentChildren
  // The meta only names the realm the sidebar already shows, so it folds away
  // on a narrow window to give the actions its room.
  metaIsScope?: boolean
  // View switches first, then secondary buttons, then the one primary last.
  actions?: ComponentChildren
  // One sentence, only where the page's purpose isn't obvious.
  lede?: ComponentChildren
  // A search or filter row that acts on the whole page.
  tools?: ComponentChildren
  back?: Back
}

const isGiven = (part: ComponentChildren): boolean => part !== undefined && part !== null && part !== false && part !== ''

// A header that holds something to press stays in view while its page scrolls,
// unless it would take too much of it. The page learns how tall it is from
// --header, so what else stays in view starts under it.
const useStays = (hasControls: boolean) => {
  const header = useRef<HTMLElement>(null)
  const [stays, setStays] = useState(false)
  useLayoutEffect(() => {
    const own = header.current
    const main = own?.closest<HTMLElement>('.main') ?? null
    // jsdom has no ResizeObserver; the app's Chromium always does.
    if (!hasControls || own === null || main === null || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      const fits = own.offsetHeight <= main.clientHeight * HEADER_STAYS_UP_TO
      main.style.setProperty('--header', `${fits ? own.offsetHeight : 0}px`)
      setStays(fits)
    }
    const size = new ResizeObserver(measure)
    size.observe(own)
    size.observe(main)
    measure()

    return () => {
      size.disconnect()
      main.style.removeProperty('--header')
      setStays(false)
    }
  }, [hasControls])

  return { header, stays }
}

// Every page's one header: its name, a line beside it, and what acts on the
// whole page. A header with no actions, lede or tools draws as a compact band.
export const PageHeader = ({ title, meta, metaIsScope = false, actions, lede, tools, back }: Props) => {
  const { header, stays } = useStays(isGiven(actions) || isGiven(tools) || back !== undefined)

  return (
    <header class={stays ? 'page-h panel stays' : 'page-h panel'} ref={header}>
      <div class="page-h-row">
        {back !== undefined && (
          <a class="chip-btn page-h-back" href={back.href}>
            <span aria-hidden="true">‹ </span>
            {back.label}
          </a>
        )}
        <h1 class="page-h-title">{title}</h1>
        {isGiven(meta) && <span class={metaIsScope ? 'page-h-meta is-scope' : 'page-h-meta'}>{meta}</span>}
        {isGiven(actions) && <div class="page-h-actions">{actions}</div>}
      </div>
      {isGiven(lede) && <p class="page-h-lede">{lede}</p>}
      {isGiven(tools) && <div class="page-h-tools">{tools}</div>}
    </header>
  )
}
