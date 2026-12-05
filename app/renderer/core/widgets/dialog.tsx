import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'

import { focusFirstError, focusFirstIn, useModalFocus } from './modal_focus'
import { useModalKeys } from './window_keys'

// A sheet (600 px) or a confirmation (480 px). Esc cancels; ⌘↩ confirms, which
// is the form's own submit, so the same checks run. While it's open the page
// behind is inert, and closing gives focus back to what opened it, or to
// `returnFocus` where that names the control that stands for it.
type Props = { title: string; isSheet?: boolean; closeLabel?: string; returnFocus?: (() => HTMLElement | null | undefined) | undefined; onCancel: () => void; onSubmit: () => void; children: ComponentChildren }

export const Dialog = ({ title, isSheet, closeLabel, returnFocus, onCancel, onSubmit, children }: Props) => {
  const box = useRef<HTMLFormElement>(null)
  useModalFocus(box, onCancel, returnFocus)
  // A submit's checks draw their errors on the next render; the look for the
  // first one waits a task, after it.
  const errorCheck = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (errorCheck.current !== null) clearTimeout(errorCheck.current)
  }, [])
  const submit = () => {
    onSubmit()
    if (errorCheck.current !== null) clearTimeout(errorCheck.current)
    errorCheck.current = setTimeout(() => {
      errorCheck.current = null
      focusFirstError(box.current)
    }, 0)
  }
  // The first field, or button, that Tab would stop on: one disabled or
  // hidden here can't take focus, and the dialog itself takes it instead.
  useLayoutEffect(() => focusFirstIn(box.current, 'input, textarea, button'), [])
  useModalKeys(box, event => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onCancel()
    } else if (event.key === 'Enter' && event.metaKey) {
      event.preventDefault()
      submit()
    }
  })

  return (
    <div class="scrim">
      <form
        ref={box}
        class={isSheet === true ? 'sheet panel' : 'confirm panel'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        noValidate
        // Pressing a button at the foot takes focus from the field, whose error
        // then pushes the button down mid-click, and the click misses. Keeping
        // the focus where it is leaves the button in place: the press itself
        // checks every field.
        onMouseDown={event => {
          if ((event.target as HTMLElement).closest('.sheet-actions') !== null) event.preventDefault()
        }}
        onSubmit={event => {
          event.preventDefault()
          submit()
        }}
      >
        {closeLabel ? <div class="sheet-heading"><h2 class="sheet-title">{title}</h2><button type="button" class="btn" onClick={onCancel}>{closeLabel}</button></div> : <h2 class="sheet-title">{title}</h2>}
        {children}
      </form>
    </div>
  )
}
