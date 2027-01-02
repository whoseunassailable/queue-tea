import { useLayoutEffect, useRef } from 'preact/hooks'

import type { EngineApi, ProjectRow, ProjectStatus, SessionState } from '../../../../../shared/engine_api'
import { UpdateControl } from '../../../update/presentation/update_control'
import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import type { Route } from '../../../../config/routing/routes'
import { Spinner } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import type { Load } from '../../state_management/workspace_store'

const statusLine = (status: ProjectStatus): string => {
  if (status.kind === 'judgement') return t.status.judgement
  if (status.kind === 'needsYou') return t.status.needsYou
  if (status.kind === 'working') return t.status.working
  if (status.kind === 'current') return t.status.current(status.title)

  return status.kind === 'nothing' ? t.status.nothing : t.status.waiting(status.count, status.title)
}

// A quest in hand that nobody works on is a ring: nothing runs.
const markOf = (session: SessionState, status: ProjectStatus): string => {
  if (session === 'none') return status.kind === 'current' ? 'mark resting' : 'mark'

  return session === 'working' || session === 'needsYou' ? 'mark working' : 'mark idle'
}

const Row = ({ row, isSelected, isElsewhere, isDetected, onPick }: { row: ProjectRow; isSelected: boolean; isElsewhere: boolean; isDetected: boolean; onPick: (key: string) => void }) => (
  <button type="button" class={isSelected ? (isElsewhere ? 'realm sel away' : 'realm sel') : 'realm'} aria-current={isSelected && !isElsewhere ? 'true' : undefined} onClick={() => onPick(row.key)}>
    {row.kind === 'unreadable' ? (
      <>
        <span class="realm-l1">
          <span class="mark" aria-hidden="true">
            ⚠
          </span>
          <span class="realm-name">{row.name}</span>
        </span>
        <span class="realm-l2">{t.unreadable.sidebar}</span>
      </>
    ) : (
      <>
        <span class="realm-l1">
          <span class={markOf(row.session, row.status)} aria-hidden="true" />
          <span class="realm-name">{row.name}</span>
          {row.waiting > 0 && <span class="count">{row.waiting}</span>}
        </span>
        <span class="realm-l2" title={statusLine(row.status)}>
          {isDetected && `${t.status.detected} · `}
          {row.status.kind === 'judgement' || row.status.kind === 'needsYou' ? <b>{statusLine(row.status)}</b> : statusLine(row.status)}
        </span>
      </>
    )}
  </button>
)

const LINKS: readonly { route: Route; label: string }[] = [
  { route: ROUTES.hoard, label: t.nav.hoard },
  { route: ROUTES.library, label: t.nav.library },
]

// The pages that are of no one realm: there the page is lit, not the realm.
const OWN_PAGES: readonly Route[] = [ROUTES.hoard, ROUTES.library, ROUTES.settings]

type SidebarProps = { engine: EngineApi; projects: Load<ProjectRow[]>; selected: string | null; detected: string | null; route: Route; onPick: (key: string) => void; onOpenFolder: () => void
  // A page's link was pressed: in a narrow window the realms come off the page.
  onGo: () => void
  // Reads the realms again. Null where the page itself says they failed.
  onRetry: (() => void) | null }

// Brings the realm you are in into view when the realms are read, when you
// change realms and when the window changes height. Scrolling away stays yours.
const useRealmInView = (selected: string | null, isReady: boolean) => {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = list.current
    if (box === null || !isReady) return undefined
    const show = () => {
      const row = box.querySelector('.realm.sel')
      if (row === null) return
      const [own, at] = [box.getBoundingClientRect(), row.getBoundingClientRect()]
      if (at.top < own.top) box.scrollTop -= own.top - at.top
      else if (at.bottom > own.bottom) box.scrollTop += at.bottom - own.bottom
    }
    show()
    // jsdom has no ResizeObserver; the app's Chromium always does.
    if (typeof ResizeObserver === 'undefined') return undefined
    const size = new ResizeObserver(show)
    size.observe(box)

    return () => size.disconnect()
  }, [selected, isReady])

  return list
}

export const Sidebar = ({ engine, projects, selected, detected, route, onPick, onOpenFolder, onGo, onRetry }: SidebarProps) => {
  const list = useRealmInView(selected, projects.status === 'ready')

  return (
    <nav class="side panel" aria-label={t.nav.realms} onClick={event => (event.target as HTMLElement).closest('a[href]') !== null && onGo()}>
      <div class="side-h">
        <span>{t.nav.realms}</span>
        <button type="button" class="icon-btn" aria-label={t.firstRun.openFolder} onClick={onOpenFolder}>
          +
        </button>
      </div>
      {/* Only the realms scroll: with many of them the ways on stay in reach. */}
      <div class="side-realms" ref={list}>
        {projects.status === 'loading' && (
          <p class="side-note" role="status">
            <Spinner />
            {t.loading.realms}
          </p>
        )}
        {projects.status === 'failed' && onRetry !== null && (
          <p class="side-note" role="alert">
            {projects.message}{' '}
            <button type="button" class="link-btn" onClick={onRetry}>
              {t.failed.tryAgain}
            </button>
          </p>
        )}
        {projects.status === 'ready' && projects.data.length === 0 && <p class="side-note">{t.firstRun.noRealms}</p>}
        {projects.status === 'ready' && projects.data.map(row => <Row key={row.key} row={row} isSelected={row.key === selected} isElsewhere={OWN_PAGES.some(page => route === page || route.startsWith(`${page}/`))} isDetected={row.key === detected} onPick={onPick} />)}
      </div>
      <nav aria-label={t.nav.elsewhere}>
        {LINKS.map(link => {
          // A page under a link keeps its link lit.
          const isHere = link.route === route
          const isUnder = route.startsWith(`${link.route}/`)
          return (
            <a key={link.route} class={isHere || isUnder ? 'side-link on' : 'side-link'} href={hrefOf(link.route)} aria-current={isHere ? 'page' : isUnder ? 'true' : undefined}>
              {link.label}
            </a>
          )
        })}
      </nav>
      <UpdateControl engine={engine} isSettings={route === ROUTES.settings} />
    </nav>
  )
}
