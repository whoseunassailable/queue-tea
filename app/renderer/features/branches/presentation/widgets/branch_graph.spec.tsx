// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BranchGraph as Graph } from '../../../../../shared/branches'
import { KeptContext } from '../../../../core/widgets/kept_state'
import type { KeptStates } from '../../../../core/widgets/kept_state'
import { t } from '../../../../l10n/en'
import { branchGraph } from '../../test_fixtures'
import { BranchGraph } from './branch_graph'

const idOf = (at: number) => at.toString(16).padStart(40, '0')
// A line of commits, newest first, with the working quest's branch on one of them.
const graphOf = (count: number, working: number | null = null): Graph => {
  const made = branchGraph()
  const commits = Array.from({ length: count }, (_, at) => ({ id: idOf(at + 1), parents: at + 1 < count ? [idOf(at + 2)] : [], message: `Commit ${at + 1}` }))

  return { ...made, heads: [{ branch: 'main', head: idOf(1) }], commits, tasks: working === null ? [] : [{ ...made.tasks[0]!, state: 'working', head: idOf(working) }] }
}

const seen = vi.fn()
const onSelect = vi.fn()
beforeEach(() => {
  seen.mockClear()
  onSelect.mockClear()
  Element.prototype.scrollIntoView = function (this: Element) { seen(this.querySelector('title')?.textContent ?? this.textContent) }
})
afterEach(() => {
  cleanup()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

const draw = (graph: Graph) => render(<BranchGraph graph={graph} realm="a" onSelect={onSelect} />)
const box = () => document.getElementById('branch-graph')!
const isFolded = () => box().classList.contains('folded')
const button = () => screen.queryByRole('button', { name: /^Show .*commits$/ })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const commit = (at: number) => `${idOf(at)} · Commit ${at}`

describe('a long commit graph', () => {
  it('shows its newest 400 px, and all of it in place when asked', () => {
    draw(graphOf(30))
    expect([isFolded(), box().style.maxHeight]).toEqual([true, '400px'])
    expect(button()!.textContent).toBe('Show all 30')
    expect(button()!.getAttribute('aria-controls')).toBe(box().id)
    fireEvent.click(button()!)
    expect([isFolded(), box().style.maxHeight]).toEqual([false, ''])
    expect(button()!.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(button()!)
    expect(isFolded()).toBe(true)
  })

  it('has nothing to fold while it fits, and has once it is zoomed in', () => {
    draw(graphOf(7))
    expect([isFolded(), button()]).toEqual([false, null])
    press(t.branches.zoomIn)
    expect([isFolded(), button()!.textContent]).toEqual([true, 'Show all 7'])
    press(t.branches.zoomOut)
    expect([isFolded(), button()]).toEqual([false, null])
  })

  it('opens for the working quest when its commit is folded away, and brings the commit into view once', () => {
    draw(graphOf(30, 20))
    press(t.branches.focus)
    expect(onSelect).toHaveBeenCalledWith('one')
    expect(isFolded()).toBe(false)
    expect(seen.mock.calls).toEqual([[commit(20)]])
    seen.mockClear()
    fireEvent.click(button()!)
    expect(seen.mock.calls, 'only the button itself, on folding').toEqual([['Show all 30']])
  })

  it('stays folded for a working quest that shows already', () => {
    draw(graphOf(30, 3))
    press(t.branches.focus)
    expect(isFolded()).toBe(true)
    expect(seen.mock.calls).toEqual([[commit(3)]])
  })

  it('stays as each realm left it', () => {
    const kept: KeptStates = new Map()
    const of = (realm: string) => (
      <KeptContext.Provider value={kept}>
        <BranchGraph graph={graphOf(30)} realm={realm} onSelect={onSelect} />
      </KeptContext.Provider>
    )
    const { rerender } = render(of('a'))
    fireEvent.click(button()!)
    rerender(of('b'))
    expect(isFolded()).toBe(true)
    rerender(of('a'))
    expect(isFolded()).toBe(false)
  })
})
