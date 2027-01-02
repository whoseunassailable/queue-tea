import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { BranchGraph as Graph } from '../../../../../shared/branches'
import { useKeptState } from '../../../../core/widgets/kept_state'
import { ShowAll } from '../../../../core/widgets/show_all'
import { t } from '../../../../l10n/en'
import { graphLayout, shortLine } from '../../domain/graph_layout'

// It opens as wide as its panel, but no smaller than can be read. Fitting it
// and zooming out stop here.
const MIN_ZOOM = .3
const READABLE_ZOOM = .7
// Folded, it shows this much of the newest commits. Opened, it's as tall as it
// is, so the page scrolls it and never a box inside the page.
const FOLDED_PX = 400

export const BranchGraph = ({ graph, realm, onSelect }: { graph: Graph; realm: string; onSelect: (id: string) => void }) => {
  const layout = useMemo(() => graphLayout(graph), [graph])
  const [zoom, setZoom] = useState(1)
  const [isAll, setAll] = useKeptState(`branches/graph/${realm}`, false)
  const scroller = useRef<HTMLDivElement>(null)
  const fitOf = (least: number) => Math.max(least, Math.min(1, (scroller.current?.clientWidth || layout.width) / layout.width))
  useLayoutEffect(() => setZoom(fitOf(READABLE_ZOOM)), [realm])
  // The commit the person asked to see, until it is drawn and in view.
  const wanted = useRef<string | null>(null)
  const reveal = () => {
    const id = wanted.current
    wanted.current = null
    if (id !== null) scroller.current?.querySelector(`[data-commit="${id}"]`)?.scrollIntoView?.({ block: 'center', inline: 'center' })
  }
  useLayoutEffect(reveal, [isAll])
  const isLong = layout.height * zoom > FOLDED_PX
  const working = graph.tasks.find(q => q.state === 'working')
  return <section class="panel panel-pad history-graph" aria-labelledby="graph-h">
    <div class="sec-row">
      <h2 id="graph-h">{t.branches.graph}</h2>
      <span class="sec-sub">{t.branches.graphSub(graph.commits.length, graph.heads.length)}</span>
    </div>
    <div class="graph-tools">
      <button class="chip-btn" type="button" onClick={() => setZoom(Math.max(MIN_ZOOM, zoom - .2))} aria-label={t.branches.zoomOut}>−</button>
      <button class="chip-btn" type="button" onClick={() => setZoom(Math.min(2, zoom + .2))} aria-label={t.branches.zoomIn}>+</button>
      <button class="chip-btn" type="button" onClick={() => setZoom(fitOf(MIN_ZOOM))}>{t.branches.fit}</button>
      <button class="chip-btn" type="button" disabled={working === undefined} onClick={() => {
        if (working === undefined) return
        onSelect(working.id)
        wanted.current = working.head
        const node = layout.nodes.find(n => n.id === working.head)
        if (!isAll && node !== undefined && node.y * zoom > FOLDED_PX) setAll(true)
        else reveal()
      }}>{t.branches.focus}</button>
    </div>
    <div class={isLong && !isAll ? 'graph-scroll folded' : 'graph-scroll'} id="branch-graph" ref={scroller} tabIndex={0} aria-label={t.branches.pan} style={isLong && !isAll ? { maxHeight: `${FOLDED_PX}px` } : undefined}>
      <svg width={layout.width * zoom} height={layout.height * zoom} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={t.branches.graphHint}>
        {layout.edges.map(edge => <path key={`${edge.from.id}-${edge.to.id}`} class="commit-edge" d={`M ${edge.from.x} ${edge.from.y} C ${edge.from.x} ${edge.from.y + 24}, ${edge.to.x} ${edge.to.y - 24}, ${edge.to.x} ${edge.to.y}`} />)}
        {layout.nodes.map(node => {
          const task = graph.tasks.find(q => q.head === node.id)
          return <g key={node.id} data-commit={node.id} transform={`translate(${node.x},${node.y})`}>
            <circle r="7" class={`commit-dot ${task?.state === 'working' ? 'observed-working' : ''}`} />
            <title>{`${node.id} · ${node.message}`}</title>
            {node.branches.length > 0 ? <g role={task ? 'button' : undefined} tabIndex={task ? 0 : undefined} aria-label={task ? t.branches.reviewNamed(task.title) : undefined} onClick={() => task && onSelect(task.id)} onKeyDown={e => { if (task && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(task.id) } }}>
              <rect x="14" y="-16" width="330" height="32" rx="8" class="commit-label-bg" />
              <text x="24" y="5" class="commit-label">{shortLine(node.branches.join(', '), 45)}</text>
            </g> : <text x="14" y="4" class="commit-caption">{node.id.slice(0, 7)} · {shortLine(node.message)}</text>}
          </g>
        })}
      </svg>
    </div>
    {isLong && <ShowAll total={graph.commits.length} what={t.branches.graphHolds} list="branch-graph" isOpen={isAll} onToggle={() => setAll(!isAll)} />}
    <p class="hint">{t.branches.graphHint} {graph.limited ? t.branches.limited : ''}</p>
  </section>
}
