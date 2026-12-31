// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'

import type { Place } from '../../../../../shared/files'
import { benches, useBench } from './bench'

const HERE: Place = { realm: 'demo', questId: null }
const QUEST: Place = { realm: 'demo', questId: 'q-1' }

describe('how a place’s editor was left', () => {
  it('is kept for each place, also after the page was gone', () => {
    const kept = benches()
    const first = renderHook(({ place }) => useBench(kept, place), { initialProps: { place: HERE } })
    act(() => first.result.current[1](was => ({ ...was, side: 'search', recent: ['a.ts'] })))
    first.rerender({ place: QUEST })
    expect(first.result.current[0]).toMatchObject({ side: 'files', recent: [] })
    act(() => first.result.current[1](was => ({ ...was, side: 'changes' })))
    first.rerender({ place: HERE })
    expect(first.result.current[0]).toMatchObject({ side: 'search', recent: ['a.ts'] })
    first.unmount()
    expect(renderHook(() => useBench(kept, QUEST)).result.current[0].side).toBe('changes')
  })

  it('adds up two changes made before the next drawing', () => {
    const kept = benches()
    const { result } = renderHook(() => useBench(kept, HERE))
    act(() => {
      const [, change] = result.current
      change(was => ({ ...was, recent: ['a.ts', ...was.recent] }))
      change(was => ({ ...was, recent: ['b.ts', ...was.recent] }))
    })
    expect(result.current[0].recent).toEqual(['b.ts', 'a.ts'])
  })
})
