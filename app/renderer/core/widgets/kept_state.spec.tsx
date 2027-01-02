// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { KeptContext, useKeptState } from './kept_state'
import type { KeptStates } from './kept_state'

afterEach(cleanup)

const Fold = ({ of: name }: { of: string }) => {
  const [count, setCount] = useKeptState(name, 0)

  return (
    <button
      type="button"
      onClick={() => {
        setCount(was => was + 1)
        setCount(was => was + 1)
      }}
      onDblClick={() => setCount(9)}
    >
      {count}
    </button>
  )
}
const draw = (kept: KeptStates, name = 'plan') =>
  render(
    <KeptContext.Provider value={kept}>
      <Fold of={name} />
    </KeptContext.Provider>,
  )
const shown = () => screen.getByRole('button').textContent

describe('a state that lasts while its page is away', () => {
  it('starts as it is given, and takes a value or a change to what it was', async () => {
    draw(new Map())
    expect(shown()).toBe('0')
    await act(() => void fireEvent.click(screen.getByRole('button')))
    expect(shown()).toBe('2')
    await act(() => void fireEvent.dblClick(screen.getByRole('button')))
    expect(shown()).toBe('9')
  })

  it('is as it was when its page comes back, and another key has its own', async () => {
    const kept: KeptStates = new Map()
    draw(kept)
    await act(() => void fireEvent.click(screen.getByRole('button')))
    cleanup()
    draw(kept, 'notes')
    expect(shown()).toBe('0')
    cleanup()
    draw(kept)
    expect(shown()).toBe('2')
  })

  it('follows its key, as when another realm opens on the same page', async () => {
    const { rerender } = render(<Fold of="a" />)
    await act(() => void fireEvent.click(screen.getByRole('button')))
    rerender(<Fold of="b" />)
    expect(shown()).toBe('0')
    rerender(<Fold of="a" />)
    expect(shown()).toBe('2')
  })
})
