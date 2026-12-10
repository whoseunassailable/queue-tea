import type { RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { FOCUS_SETTLE_MS } from '../constants/constants'

// What stays pressable over an open dialog: the toasts draw above the scrim,
// so the mouse reaches them, and a live region that's inert is never read out.
const OVER_DIALOGS = '[data-over-dialogs]'

// The modal dialogs open now, the newest last, each with the way it closes.
type Open = { box: HTMLElement; close: RefObject<(() => void) | undefined> }
const opened: Open[] = []

// Whether a modal dialog is open: one that holds its focus here, or any other
// marked modal. While one is, the keys of the page behind it do nothing.
export const isModalOpen = () => opened.length > 0 || document.querySelector('[aria-modal="true"]') !== null

// Whether this dialog is the one on top, whose keys act: one under another is
// inert, as is everything behind the newest.
export const isTopModal = (box: HTMLElement | null) => box !== null && box.isConnected && box.closest('[inert]') === null

// Closes every open modal dialog, the newest first, as its own Esc would.
// For an action that takes the window to another page, so no dialog is left
// over the new one.
export const closeOpenModals = () => {
  for (const modal of [...opened].reverse()) modal.close.current?.()
}

// Every element beside the path from the dialog up to the body, so nothing
// behind the scrim takes focus, a press or a screen reader's attention. Only
// what wasn't inert already is listed, so closing puts back just those.
const coverBehind = (dialog: HTMLElement): HTMLElement[] => {
  const covered: HTMLElement[] = []
  for (let at: HTMLElement | null = dialog; at !== null && at !== document.body; at = at.parentElement) {
    for (const sibling of at.parentElement?.children ?? []) {
      if (sibling === at || !(sibling instanceof HTMLElement) || sibling.hasAttribute('inert') || sibling.matches(OVER_DIALOGS)) continue
      sibling.setAttribute('inert', '')
      covered.push(sibling)
    }
  }

  return covered
}

// Where focus goes when what opened the dialog is gone: the page's heading,
// the one in its header before any other, and never a title inside the
// details beside the list (Home's quest in hand), which names an item, not
// the page. The page itself only on one with no heading of its own.
const pageLanding = () => {
  const headings = [...document.querySelectorAll<HTMLElement>('.main h1')]

  return headings.find(heading => heading.closest('.page-h') !== null) ?? headings.find(heading => heading.closest('.ld-detail') === null) ?? document.querySelector<HTMLElement>('.main')
}

// Focus on an element that isn't a control: it takes focus from code only,
// and a tab stop added for it goes again once focus leaves it.
const land = (target: HTMLElement) => {
  if (!target.hasAttribute('tabindex')) {
    target.tabIndex = -1
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true })
  }
  target.focus({ preventScroll: true })
}

// Focus on the page's heading, when what had it is gone and nothing nearer
// is left to take it.
export const landOnPage = () => {
  const landing = pageLanding()
  if (landing !== null) land(landing)
}

// Whether focus is on that landing, where it waits for nothing in particular.
export const isOnPageLanding = () => document.activeElement !== null && document.activeElement === pageLanding()

// An action that closes the dialog and then goes to another page (a toast's
// Open) draws that page only after focus has gone back, so the opener it went
// back to, or the old page's heading, is about to go. For a moment after a
// close, focus that falls to nothing as the page draws, or still rests on the
// page itself, moves on to the heading of whatever page has drawn.
const settleOnPage = () => {
  const main = document.querySelector<HTMLElement>('.main')
  if (main === null) return
  const watch = new MutationObserver(() => {
    const now = document.activeElement
    if (now !== null && now !== document.body && now !== main) return
    const next = pageLanding()
    if (next !== null && next !== now) land(next)
  })
  watch.observe(main, { childList: true, subtree: true })
  setTimeout(() => watch.disconnect(), FOCUS_SETTLE_MS)
}

// An action that takes the window to another page from a control that goes
// with it (a toast's Open): with no dialog over the page, nothing gives focus
// back, so it lands on this page's heading now and moves on to the next
// page's once that has drawn, as it does when a dialog closes first.
export const landOnNextPage = () => {
  const now = document.activeElement
  const isGoing = now === null || now === document.body || now.closest(OVER_DIALOGS) !== null
  if (isGoing && opened.length === 0) landOnPage()
  settleOnPage()
}

const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]'

// Laid out and not hidden. A window that lays nothing out (the specs') counts
// everything as shown.
const isShown = (element: HTMLElement) => (typeof element.checkVisibility === 'function' ? element.checkVisibility() : true)

// What Tab stops on inside the dialog, in order: shown, enabled, not taken out
// of the order, not folded away, and one radio for each group.
const tabStopsIn = (box: HTMLElement) =>
  [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element => {
    if (element.tabIndex < 0 || (element as HTMLButtonElement).disabled || !isShown(element) || element.closest('[inert]') !== null) return false
    const folded = element.closest('details:not([open])')
    if (folded !== null && element !== folded.querySelector(':scope > summary')) return false
    if (element instanceof HTMLInputElement && element.type === 'radio' && !element.checked) {
      const group = element.form?.elements.namedItem(element.name)
      return !(group instanceof RadioNodeList && [...group].some(radio => (radio as HTMLInputElement).checked))
    }

    return true
  })

// With the page behind inert, Tab past the last stop would still leave for the
// window itself; it goes round to the first instead, and Shift+Tab the other way.
// From anywhere that isn't a stop (the body, or a button just disabled under
// the focus), Tab goes to the first and Shift+Tab to the last.
const wrapTab = (box: HTMLElement, event: KeyboardEvent) => {
  // A dialog under another one is inert, and leaves Tab to the one on top.
  if (event.key !== 'Tab' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || box.closest('[inert]') !== null) return
  const stops = tabStopsIn(box)
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (first === undefined || last === undefined) return
  const now = document.activeElement
  const isOffStop = !stops.includes(now as HTMLElement)
  if (event.shiftKey && (now === first || isOffStop)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (now === last || isOffStop)) {
    event.preventDefault()
    first.focus()
  }
}

const canTakeFocus = (element: HTMLElement | null): element is HTMLElement => element !== null && element !== document.body && element.isConnected && element.closest('[inert]') === null && !(element as HTMLButtonElement).disabled

// A control disabled under the focus because there's no further to go (Next
// on the last finding) hands focus to the nearest enabled control of its own
// group (Previous), so the ring stays where the person is working. Only
// within a group: a button disabled while it saves leaves the others beside
// it live, and a second Enter must never land on Cancel.
const standInFor = (held: HTMLElement, box: HTMLElement): HTMLElement | null => {
  const group = held.parentElement?.closest<HTMLElement>('[role="group"], [role="toolbar"]') ?? null
  if (group === null || group === box || !box.contains(group)) return null
  const stops = tabStopsIn(group)
  const before = stops.filter(stop => (stop.compareDocumentPosition(held) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)

  return before[before.length - 1] ?? stops[0] ?? null
}

// A modal dialog's focus: what had focus when it opened is remembered, the
// page behind is inert while it's open, Tab and Shift+Tab go round inside it,
// and closing gives focus back to what opened it, or to the page's heading
// (once the page it lands on has drawn) when that has gone. Focus moved
// elsewhere on purpose as it closes is kept.
// The opener is read while the dialog first draws, before anything inside it
// takes focus. A dialog that something other than a press opens (a drag, or
// the end of a slow read whose button was disabled meanwhile) names in
// `returnFocus` the control that stands for it.
export const useModalFocus = (dialog: RefObject<HTMLElement>, onClose: () => void, returnFocus?: () => HTMLElement | null | undefined) => {
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  const target = useRef(returnFocus)
  target.current = returnFocus
  const close = useRef<(() => void) | undefined>(onClose)
  close.current = onClose
  useLayoutEffect(() => {
    const box = dialog.current
    if (box === null) return undefined
    const covered = coverBehind(box)
    const modal: Open = { box, close }
    opened.push(modal)
    const onKey = (event: KeyboardEvent) => wrapTab(box, event)
    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
      opened.splice(opened.indexOf(modal), 1)
      for (const element of covered) element.removeAttribute('inert')
      const now = document.activeElement
      // A toast's button pressed over the dialog goes with the toast.
      const isLost = now === null || now === document.body || box.contains(now) || now.closest(OVER_DIALOGS) !== null
      if (!isLost) return
      const named = target.current?.() ?? null
      const back = canTakeFocus(named) ? named : opener
      if (canTakeFocus(back)) back.focus()
      if (document.activeElement !== back) landOnPage()
      settleOnPage()
    }
  }, [])
  // Once the dialog's own first focus has run: when nothing inside it took
  // focus (its first control not drawn yet, disabled or hidden), the dialog
  // itself takes it, so its name is read out and Tab starts inside it, never
  // on the inert page behind. And when the control holding focus goes as the
  // dialog draws again (a "still reading" button replaced by the draft),
  // focus moves to its first control rather than dropping onto nothing.
  useEffect(() => {
    const box = dialog.current
    if (box === null) return undefined
    if (!box.contains(document.activeElement)) focusDialog(box)
    let held = box.contains(document.activeElement) ? document.activeElement : null
    // A control disabled under the focus (a choice while its decision saves),
    // which gets the focus back when it's enabled again.
    let parked: HTMLElement | null = null
    const onFocusIn = (event: FocusEvent) => {
      held = event.target instanceof Element ? event.target : null
    }
    box.addEventListener('focusin', onFocusIn)
    const watch = new MutationObserver(() => {
      const now = document.activeElement
      if (parked !== null) {
        const was = parked
        if (now === box && canTakeFocus(was) && box.contains(was)) {
          parked = null
          was.focus()
          return
        }
        if (now !== box || !was.isConnected) parked = null
      }
      // Disabling the focused control drops focus onto nothing a moment
      // later. A control beside it in its group takes it, or else the dialog
      // does, until the control is enabled again, so Tab and the reader stay
      // inside.
      if (held instanceof HTMLElement && held.isConnected && held.matches(':disabled') && (now === held || now === null || now === document.body)) {
        const standIn = standInFor(held, box)
        if (standIn !== null) {
          standIn.focus()
          return
        }
        parked = held
        focusDialog(box)
        return
      }
      if (held === null || held.isConnected || (now !== null && now !== document.body)) return
      held = null
      focusFirstIn(box)
      if (!box.contains(document.activeElement)) focusDialog(box)
    })
    watch.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] })

    return () => {
      watch.disconnect()
      box.removeEventListener('focusin', onFocusIn)
    }
  }, [])
}

// The dialog itself, for when nothing in it can take focus.
const focusDialog = (box: HTMLElement) => {
  if (!box.hasAttribute('tabindex')) box.tabIndex = -1
  box.focus({ preventScroll: true })
}

// The first control a dialog opens on: the first of `preferred` that Tab
// would stop on (shown, enabled, not folded away), else its first stop.
export const focusFirstIn = (box: HTMLElement | null, preferred = 'input, textarea, select, button') => {
  if (box === null) return
  const stops = tabStopsIn(box)
  ;(stops.find(element => element.matches(preferred)) ?? stops[0])?.focus()
}

// After a submit that the form's own checks stopped, the first field in error
// takes focus, so its message (the field's description) is read out. A form
// that saved, is saving or failed in the engine shows no field error, and
// keeps its focus. An error that describes one part of its group (Part of's
// saga list, not its On its own) sends focus to that part.
const FIELD = 'input:not(:disabled), textarea:not(:disabled), select:not(:disabled)'

export const focusFirstError = (form: HTMLElement | null) => {
  const error = form?.querySelector('.field-error')
  const described = error?.id ? [...(form?.querySelectorAll<HTMLElement>('[aria-describedby]') ?? [])].find(element => element.getAttribute('aria-describedby')!.split(' ').includes(error.id)) : undefined
  const owner = described ?? error?.closest('.form-field, .form-group')
  const field = owner?.matches(FIELD) === true ? owner : owner?.querySelector<HTMLElement>(FIELD)
  if (field == null || field === document.activeElement) return
  // An error inside a folded "Optional" section opens it, so the field shows.
  const folded = field.closest('details:not([open])')
  if (folded instanceof HTMLDetailsElement) folded.open = true
  field.focus()
}
