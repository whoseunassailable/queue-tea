import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { useEngineRead } from '../../../../core/api/use_engine_read'
import { Dialog } from '../../../../core/widgets/dialog'
import { useWindowKeys } from '../../../../core/widgets/window_keys'
import { t } from '../../../../l10n/en'
import { closed, isWithin, kept, movedTo, opened, pathsOf, picked, removed, renamed, split } from '../../domain/editor_tabs'
import type { Tabs } from '../../domain/editor_tabs'
import { opensFor } from '../../domain/explorer'
import { typeOf } from '../../domain/file_kind'
import { RECENT_KEPT, useBench } from '../state_management/bench'
import type { Benches, Side } from '../state_management/bench'
import { editorModule } from '../state_management/editor_module'
import { isDirty, keyOfPlace } from '../state_management/file_store'
import type { Doc, FileStores } from '../state_management/file_store'
import { LOOK_MS, useDocs, useLook, useWatched } from '../state_management/use_place'
import type { Order, Spot } from './code_editor'
import { Explorer } from './explorer'
import { FileView, hasViews, lookOf } from './file_view'
import { OpenByName } from './open_by_name'
import { SearchPane } from './search_pane'
import { TabStrip } from './tab_strip'
import '../files.css'

export type OpenAsk = { path: string; line: number | null; column: number; key: number }
type Props = {
  engine: EngineApi
  place: Place
  places: readonly { questId: string | null; name: string }[]
  stores: FileStores
  kept: Benches
  // A file asked for from outside: the chat, or a quest's changes.
  wanted: OpenAsk | null
  onWanted: () => void
  isAutoSaving: boolean
  changes: ComponentChildren
  onPlace: (questId: string | null) => void
  onAutoSave: (isOn: boolean) => void
  onProblem: (message: string) => void
  // The file in front, whenever another one is.
  onFront?: (path: string | null) => void
}

const SIDES: readonly Side[] = ['files', 'search', 'changes']

// A newer file on the disk, or one that is gone: nothing is written until one
// of the two is picked.
const Newer = ({ doc, onMine, onTheirs }: { doc: Doc; onMine: () => void; onTheirs: () => void }) => {
  if (doc.theirs === null) return doc.problem === null ? null : <p class="fl-strip-note" role="alert">{doc.problem}</p>
  const { isGone } = doc.theirs
  // Only a text can be put back: of a picture nothing is held to write.
  const canKeep = doc.read?.kind === 'text'

  return (
    <div class="fl-strip-note" role="alert">
      <span>{isGone ? t.code.goneLine : t.code.newerLine}</span>
      {canKeep && <button type="button" class="chip-btn" onClick={onMine}>{isGone ? t.code.putBack : t.code.keepMine}</button>}
      <button type="button" class="chip-btn" onClick={onTheirs}>{isGone ? t.code.closeIt : t.code.takeTheirs}</button>
    </div>
  )
}

// A link writes a space as %20. A name with a % of its own stays as it is.
const addressed = (href: string): string => {
  try {
    return decodeURIComponent(href)
  } catch {
    return href
  }
}

// The files of one place: the tree, find in files and what changed on the
// left, and up to two panes of open files.
export const Workbench = ({ engine, place, places, stores, kept: keptBenches, wanted, onWanted, isAutoSaving, changes, onPlace, onAutoSave, onProblem, onFront }: Props) => {
  const store = stores.of(place)
  const docs = useDocs(store)
  const [bench, change] = useBench(keptBenches, place)
  const [spot, setSpot] = useState<Spot | null>(null)
  // Where the cursor is in each pane.
  const [cursors, setCursors] = useState<Readonly<Record<number, { line: number; column: number }>>>({})
  // What the bar below asked of the editor in one pane, until it is done.
  const [order, setOrder] = useState<{ pane: number; what: Order } | null>(null)
  const [isFinding, setFinding] = useState(false)
  const [searched, setSearched] = useState(() => keptBenches.searchIn(place.realm))
  // How often the search was asked for.
  const [asked, setAsked] = useState(0)
  const [closing, setClosing] = useState<{ pane: number; path: string; why: 'unsaved' | 'running' } | null>(null)
  const placeKey = keyOfPlace(place)
  // With the place it is about: the folder before says nothing of this one.
  const about = useEngineRead(engine, async () => {
    const answer = await engine.readPlace(place)

    return answer.ok ? { ok: true, data: { ...answer.data, of: placeKey } } : answer
  }, [place.realm, place.questId])
  const view = about.load.status === 'ready' && about.load.data.of === placeKey ? about.load.data : null
  // A session may start here, or the branch change, at any time.
  useLook(about.refresh, 2 * LOOK_MS)
  const { tabs } = bench
  const shown = tabs.panes.flatMap(pane => (pane.active === null ? [] : [pane.active]))
  const dirty = useMemo(() => new Set([...docs.values()].filter(isDirty).map(doc => doc.path)), [docs])
  useWatched(store, shown)
  useEffect(() => shown.forEach(store.open), [store, shown.join('\n')])
  useEffect(() => stores.setAutoSave(isAutoSaving), [stores, isAutoSaving])

  const setTabs = (next: (was: Tabs) => Tabs) => change(was => ({ ...was, tabs: next(was.tabs) }))
  const show = (path: string, isPreview: boolean, at: { line: number; column: number } | null = null) => {
    store.open(path)
    const before = keptBenches.of(place).tabs
    const after = opened(before, path, isPreview)
    change(was => ({ ...was, tabs: after, open: new Set([...was.open, ...opensFor(path)]), recent: [path, ...was.recent.filter(one => one !== path)].slice(0, RECENT_KEPT), looks: at === null ? was.looks : { ...was.looks, [path]: 'text' } }))
    if (at !== null) setSpot({ path, ...at, key: Date.now() })
    // One only looked at gave its tab to this one.
    pathsOf(before).filter(one => !dirty.has(one)).forEach(one => letGo(after, one))
  }
  useEffect(() => {
    if (wanted === null) return
    show(wanted.path, false, wanted.line === null ? null : { line: wanted.line, column: wanted.column })
    // Asked for once: closed, it stays closed when the workbench is drawn again.
    onWanted()
  }, [wanted?.key])
  // A notebook with a Python of its own keeps its tab, or nothing would show it.
  useEffect(() => stores.runs.subscribe(() => {
    const running = pathsOf(keptBenches.of(place).tabs).filter(path => stores.runs.kernelOf(place, path) !== null)
    if (running.length > 0) setTabs(was => running.reduce(kept, was))
  }), [stores, place.realm, place.questId])
  const forgetText = (path: string) => void editorModule().then(({ forgetFile }) => forgetFile(place, path), () => onProblem(t.code.editorFailed))
  // A file no tab shows any more is let go, unless it holds unsaved words.
  const letGo = (left: Tabs, path: string) => {
    if (pathsOf(left).includes(path)) return
    store.forget(path)
    // Nothing would show that its Python still runs, or offer to end it.
    void stores.runs.end(place, path)
    forgetText(path)
  }
  const close = (pane: number, path: string, isSure: boolean) => {
    const left = closed(tabs, pane, path)
    const isLast = !pathsOf(left).includes(path)
    if (!isSure && isLast && stores.runs.isBusy(place, path)) return setClosing({ pane, path, why: 'running' })
    if (!isSure && isLast && dirty.has(path)) return setClosing({ pane, path, why: 'unsaved' })
    setClosing(null)
    setTabs(was => closed(was, pane, path))
    letGo(left, path)
  }
  // A link in a Markdown file is relative to that file.
  const follow = (from: string, href: string) => {
    const [written = ''] = href.split('#')
    // A link to a part of this page leads nowhere else.
    if (written === '') return
    const plain = addressed(written)
    const parts = plain.startsWith('/') ? [] : from.split('/').slice(0, -1)
    for (const part of plain.split('/')) {
      if (part === '..') parts.pop()
      else if (part !== '' && part !== '.') parts.push(part)
    }
    if (parts.length > 0) show(parts.join('/'), false)
  }

  const turnTo = (side: Side) => {
    change(was => ({ ...was, side }))
    if (side === 'search') setAsked(times => times + 1)
  }
  useWindowKeys(event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return
    const key = event.key.toLowerCase()
    const front = tabs.panes[tabs.focused]?.active ?? null
    if (key === 'p' && !event.shiftKey) setFinding(true)
    // The text editor has this key itself; a table and a notebook don't.
    else if (key === 's' && !event.shiftKey) {
      if (front !== null) void store.save(front)
    }
    else if (key === 'f' && event.shiftKey) turnTo('search')
    else if (key === 'w' && !event.shiftKey) {
      // With no file left it still ends here, or the menu would close the window.
      if (front !== null) close(tabs.focused, front, false)
    } else return
    event.preventDefault()
  })

  const front = docs.get(tabs.panes[tabs.focused]?.active ?? '') ?? null
  const frontPath = front?.path ?? null
  useEffect(() => onFront?.(frontPath), [frontPath])
  const cursor = cursors[tabs.focused]

  return (
    <div class="fl-bench">
      <aside class="fl-side panel" aria-label={t.code.files}>
        <label class="fl-place">
          <span class="sr">{t.code.place}</span>
          <select class="chip-select" value={place.questId ?? ''} onChange={event => onPlace(event.currentTarget.value || null)}>
            {places.map(one => <option key={one.questId ?? ''} value={one.questId ?? ''}>{one.name}</option>)}
          </select>
        </label>
        <div class="seg" role="group" aria-label={t.code.sideLabel}>
          {SIDES.map(side => <button key={side} type="button" class={side === bench.side ? 'on' : ''} aria-pressed={side === bench.side} onClick={() => turnTo(side)}>{t.code.sides[side]}</button>)}
        </div>
        {bench.side === 'files' && (
          <Explorer
            key={`${place.realm}/${place.questId}`}
            engine={engine}
            place={place}
            open={bench.open}
            active={front?.path ?? null}
            dirty={dirty}
            onFolder={(path, isOpen) => change(was => ({ ...was, open: new Set(isOpen ? [...was.open, path] : [...was.open].filter(one => one !== path)) }))}
            onFile={(path, isKept) => show(path, !isKept)}
            onRenamed={(before, after) => {
              store.renamed(before, after)
              const moved = (path: string) => movedTo(path, before, after)
              change(was => ({ ...was, tabs: renamed(was.tabs, before, after), open: new Set([...was.open].map(moved)), recent: was.recent.map(moved), looks: Object.fromEntries(Object.entries(was.looks).map(([path, look]) => [moved(path), look])) }))
              pathsOf(tabs).filter(path => path === before || path.startsWith(`${before}/`)).forEach(forgetText)
            }}
            onTrashed={path => {
              const left = removed(tabs, path)
              change(was => ({ ...was, tabs: removed(was.tabs, path), open: new Set([...was.open].filter(one => !isWithin(one, path))) }))
              pathsOf(tabs).forEach(one => letGo(left, one))
            }}
            onProblem={onProblem}
          />
        )}
        {bench.side === 'search' && <SearchPane engine={engine} place={place} wanted={searched} asked={asked} onWant={wanted => { keptBenches.keepSearch(place.realm, wanted); setSearched(wanted) }} onOpen={hit => show(hit.path, true, { line: hit.line, column: hit.column })} />}
        {bench.side === 'changes' && changes}
      </aside>
      <section class="fl-panes panel" aria-label={t.code.editor}>
        {view?.working != null && <p class="fl-strip-note" role="status">{t.code.working(view.working)}</p>}
        <div class="fl-columns">
          {tabs.panes.map((pane, i) => {
            const doc = docs.get(pane.active ?? '') ?? null

            return (
              <div key={i} class={i === tabs.focused ? 'fl-pane on' : 'fl-pane'} onPointerDown={() => i !== tabs.focused && pane.active !== null && setTabs(was => picked(was, i, pane.active!))}>
                {pane.tabs.length > 0 && (
                  <TabStrip
                    pane={pane}
                    dirty={dirty}
                    canSplit={tabs.panes.length === 1}
                    onPick={path => setTabs(was => picked(was, i, path))}
                    onKeep={path => setTabs(was => kept(was, path))}
                    onClose={path => close(i, path, false)}
                    onSplit={() => setTabs(split)}
                  />
                )}
                {doc === null ? (
                  <div class="fl-empty">
                    <p>{t.code.noneOpen}</p>
                    <button type="button" class="btn" onClick={() => setFinding(true)}>{t.code.openByName}</button>
                  </div>
                ) : (
                  <>
                    {hasViews(doc) && (
                      <div class="seg fl-looks" role="group" aria-label={t.code.look}>
                        {(['text', 'view'] as const).map(look => <button key={look} type="button" class={lookOf(doc.path, bench.looks[doc.path]) === look ? 'on' : ''} aria-pressed={lookOf(doc.path, bench.looks[doc.path]) === look} onClick={() => change(was => ({ ...was, looks: { ...was.looks, [doc.path]: look } }))}>{t.code.looks[look]}</button>)}
                      </div>
                    )}
                    <Newer doc={doc} onMine={() => store.keepMine(doc.path)} onTheirs={() => {
                      const isGone = doc.theirs?.isGone === true
                      store.takeTheirs(doc.path)
                      if (!isGone) return
                      const left = removed(tabs, doc.path)
                      setTabs(was => removed(was, doc.path))
                      letGo(left, doc.path)
                    }} />
                    <div class="fl-file">
                      <FileView
                        engine={engine}
                        store={store}
                        runs={stores.runs}
                        doc={doc}
                        look={lookOf(doc.path, bench.looks[doc.path])}
                        spot={i === tabs.focused ? spot : null}
                        order={order?.pane === i ? order.what : null}
                        onOrder={() => setOrder(null)}
                        on={{
                          onEdit: (path, text) => { store.edit(path, text); if (pane.tabs.some(tab => tab.path === path && tab.isPreview)) setTabs(was => kept(was, path)) },
                          onSave: path => void store.save(path),
                          onCursor: (line, column) => setCursors(was => ({ ...was, [i]: { line, column } })),
                          onGoTo: (path, line, column) => show(path, false, { line, column }),
                          onFocus: () => i !== tabs.focused && pane.active !== null && setTabs(was => picked(was, i, pane.active!)),
                        }}
                        onSpot={() => setSpot(null)}
                        onFile={href => follow(doc.path, href)}
                        onProblem={onProblem}
                      />
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
        <footer class="fl-status">
          <span class="mono" title={view?.folder}>{view === null ? '' : (view.branch ?? t.code.noBranch)}</span>
          <span class="grow" />
          {front !== null && front.read?.kind === 'text' && (
            <>
              <span role="status">{front.isSaving ? t.code.saving : isDirty(front) ? t.code.unsaved : t.code.saved}</span>
              {isDirty(front) && <button type="button" class="link-btn" onClick={() => void store.save(front.path)}>{t.code.save}</button>}
              {lookOf(front.path, bench.looks[front.path]) === 'text' && (
                <>
                  {!front.read.isReadOnly && <button type="button" class="link-btn" onClick={() => setOrder({ pane: tabs.focused, what: 'change' })}>{t.code.changeOpen}</button>}
                  <button type="button" class="link-btn" onClick={() => setOrder({ pane: tabs.focused, what: 'format' })}>{t.code.format}</button>
                  {cursor !== undefined && <span title={t.code.at(cursor.line, cursor.column)}><span aria-hidden="true">{t.code.atShort(cursor.line, cursor.column)}</span><span class="sr">{t.code.at(cursor.line, cursor.column)}</span></span>}
                </>
              )}
              <span>{typeOf(front.path).label}</span>
            </>
          )}
          <label class="fl-auto"><input type="checkbox" checked={isAutoSaving} onChange={event => onAutoSave(event.currentTarget.checked)} /> {t.code.autoSave}</label>
        </footer>
      </section>
      {isFinding && <OpenByName engine={engine} place={place} recent={bench.recent} onOpen={path => show(path, false)} onClose={() => setFinding(false)} />}
      {closing?.why === 'running' && (
        <Dialog title={t.code.closeRunningTitle(closing.path)} onCancel={() => setClosing(null)} onSubmit={() => void store.save(closing.path).then(isSaved => (isSaved ? close(closing.pane, closing.path, true) : setClosing({ ...closing, why: 'unsaved' })))}>
          <p>{t.code.closeRunningLine}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setClosing(null)}>{t.actions.cancel}</button>
            <button type="submit" class="btn primary">{t.code.closeAndStop}</button>
          </div>
        </Dialog>
      )}
      {closing?.why === 'unsaved' && (
        <Dialog title={t.code.closeTitle(closing.path)} onCancel={() => setClosing(null)} onSubmit={() => void store.save(closing.path).then(isSaved => (isSaved ? close(closing.pane, closing.path, true) : setClosing(null)))}>
          <p>{t.code.closeLine}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setClosing(null)}>{t.actions.cancel}</button>
            <button type="button" class="btn" onClick={() => close(closing.pane, closing.path, true)}>{t.code.dontSave}</button>
            <button type="submit" class="btn primary">{t.code.save}</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
