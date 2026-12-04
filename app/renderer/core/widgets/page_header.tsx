import type { ComponentChildren } from 'preact'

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

// Every page's one header: its name, a line beside it, and what acts on the
// whole page. A header with no actions, lede or tools draws as a compact band.
export const PageHeader = ({ title, meta, metaIsScope = false, actions, lede, tools, back }: Props) => (
  <header class="page-h panel">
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
