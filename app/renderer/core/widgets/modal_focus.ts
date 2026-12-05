import type { RefObject } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

// What stays pressable over an open dialog: the toasts draw above the scrim,
// so the mouse reaches them, and a live region that's inert is never read out.
const OVER_DIALOGS = '[data-over-dialogs]'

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

// Where focus goes when what opened the dialog is gone: the page's heading.
const focusFallback = () => {
  const heading = document.querySelector<HTMLElement>('.main h1')
  if (heading === null) return
  if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
  heading.focus({ preventScroll: true })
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

// A modal dialog's focus: what had focus when it opened is remembered, the
// page behind is inert while it's open, Tab and Shift+Tab go round inside it,
// and closing gives focus back to what opened it, or to the page's heading
// when that has gone. Focus moved elsewhere on purpose as it closes is kept.
// The opener is read while the dialog first draws, before anything inside it
// takes focus. A dialog that something other than a press opens (a drag, or
// the end of a slow read whose button was disabled meanwhile) names in
// `returnFocus` the control that stands for it.
export const useModalFocus = (dialog: RefObject<HTMLElement>, returnFocus?: () => HTMLElement | null | undefined) => {
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  const target = useRef(returnFocus)
  target.current = returnFocus
  useLayoutEffect(() => {
    const box = dialog.current
    if (box === null) return undefined
    const covered = coverBehind(box)
    const onKey = (event: KeyboardEvent) => wrapTab(box, event)
    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
      for (const element of covered) element.removeAttribute('inert')
      const now = document.activeElement
      const isLost = now === null || now === document.body || box.contains(now)
      if (!isLost) return
      const named = target.current?.() ?? null
      const back = canTakeFocus(named) ? named : opener
      if (canTakeFocus(back)) back.focus()
      if (document.activeElement !== back) focusFallback()
    }
  }, [])
}

// After a submit that the form's own checks stopped, the first field in error
// takes focus, so its message (the field's description) is read out. A form
// that saved, is saving or failed in the engine shows no field error, and
// keeps its focus.
export const focusFirstError = (form: HTMLElement | null) => {
  const error = form?.querySelector('.field-error')
  const field = error?.closest('.form-field, .form-group')?.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled), select:not(:disabled)')
  if (field == null || field === document.activeElement) return
  // An error inside a folded "Optional" section opens it, so the field shows.
  const folded = field.closest('details:not([open])')
  if (folded instanceof HTMLDetailsElement) folded.open = true
  field.focus()
}
