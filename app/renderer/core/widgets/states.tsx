import type { ComponentChildren } from 'preact'

import { t } from '../../l10n/en'

export const Spinner = () => (
  <svg class="spinner" viewBox="0 0 24 24" width="22" height="22" role="presentation" aria-hidden="true">
    <circle class="spinner-track" cx="12" cy="12" r="9" />
    <circle class="spinner-arc" cx="12" cy="12" r="9" />
  </svg>
)

const Mark = () => (
  <span class="state-mark" aria-hidden="true">
    !
  </span>
)

// The slot form: the panel takes the place the content would take, the full
// width of its column, with its contents centred. Art and a hint are for it.
type Slot = { isSlot?: boolean; art?: ComponentChildren; hint?: ComponentChildren }

const isGiven = (part: ComponentChildren): boolean => part !== undefined && part !== null && part !== false && part !== ''

const classOf = (isSlot: boolean, isFailed = false): string => ['state', 'panel', isSlot ? 'state-slot' : '', isSlot && isFailed ? 'is-failed' : ''].filter(name => name !== '').join(' ')

const Art = ({ art }: { art: ComponentChildren }) =>
  isGiven(art) ? (
    <div class="state-art" aria-hidden="true">
      {art}
    </div>
  ) : null

const Hint = ({ hint }: { hint: ComponentChildren }) => (isGiven(hint) ? <p class="state-hint">{hint}</p> : null)

// The three states every view that waits shows: loading, failed and empty.
// They share one panel, so a page's states look alike wherever they appear.
export const Loading = ({ line, children }: { line: string; children?: ComponentChildren }) => (
  <div class="state panel" role="status">
    <Spinner />
    <p class="state-line">{line}</p>
    {children}
  </div>
)

// What went wrong, in plain words, and a way to try again. A screen that has
// another way to put it right, such as showing the folder, passes it as a
// child, and it sits beside Try again. The slot form marks the title in the
// danger colour.
export const Failed = ({ title, message, onRetry, isSlot = false, art, hint, children }: { title?: string; message: ComponentChildren; onRetry: () => void; children?: ComponentChildren } & Slot) => (
  <div class={classOf(isSlot, true)} role="alert">
    {isSlot && <Art art={art} />}
    {title !== undefined && (
      <h2 class="state-title">
        {isSlot && <Mark />}
        {title}
      </h2>
    )}
    <p class="state-line">
      {isSlot && title === undefined && <Mark />}
      {message}
    </p>
    {isSlot && <Hint hint={hint} />}
    <div class="state-actions">
      <button type="button" class="btn" onClick={onRetry}>
        {t.failed.tryAgain}
      </button>
      {children}
    </div>
  </div>
)

// Nothing was found, and what to try next. In the slot form the line can name
// an action in bold, and its button, passed as a child, sits centred under it;
// the header then leaves that button out.
export const Empty = ({ title, line, isSlot = false, art, hint, children }: { title: string; line: ComponentChildren; children?: ComponentChildren } & Slot) => (
  <div class={classOf(isSlot)}>
    {isSlot && <Art art={art} />}
    <h2 class="state-title">{title}</h2>
    <p class="state-line">{line}</p>
    {isSlot && <Hint hint={hint} />}
    {isSlot && isGiven(children) ? <div class="state-actions">{children}</div> : children}
  </div>
)

// A line that names an action in bold, as an empty slot's does: the words
// before it, the action's name without its ellipsis, and the words after it.
export const ActionLine = ({ parts }: { parts: { before: string; action: string; after: string } }) => (
  <>
    {parts.before}
    <b>{parts.action}</b>
    {parts.after}
  </>
)

// A part of the page failed while the rest drew: one row, inside the panel the
// failed part belongs to, never loose between panels. A detail that says more
// than the line, such as the engine's own words, shows on hover.
export const Notice = ({ line, detail, onRetry }: { line: string; detail?: string | null; onRetry: () => void }) => (
  <div class="state-notice" role="alert" title={detail != null && detail !== line ? detail : undefined}>
    <Mark />
    <span>{line}</span>
    <button type="button" class="chip-btn" onClick={onRetry}>
      {t.failed.tryAgain}
    </button>
  </div>
)
