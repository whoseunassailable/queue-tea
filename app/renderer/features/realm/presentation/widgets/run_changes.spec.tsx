// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import { fakeEngine } from '../../../../test_support'
import { RunChanges } from './run_changes'

const drawn: string[] = []
vi.mock('../../../files/data/monaco', () => ({ makeDiff: (_box: HTMLElement, { after }: { after: string }) => { drawn.push(after); return { dispose: () => {} } } }))

const A_WHILE_MS = 6_000
const PLACE = { realm: 'demo', questId: 'q-1' }
let files: string[]
let after: string
let readChanges: ReturnType<typeof vi.fn<EngineApi['readChanges']>>
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const see = (state: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })

beforeEach(async () => {
  vi.useFakeTimers()
  drawn.length = 0
  files = ['a.ts']
  after = 'one'
  readChanges = vi.fn<EngineApi['readChanges']>(async () => ({ ok: true, data: { branch: 'main', base: 'main', files: files.map(path => ({ path, from: null, kind: 'changed' as const, added: 1, removed: 1 })) } }))
  const { engine } = fakeEngine({ readChanges, readSides: async () => ({ ok: true, data: { before: 'zero', after, isBinary: false } }) })
  render(<RunChanges engine={engine} place={PLACE} onOpenFile={() => {}} />)
  await wait(0)
})
afterEach(() => {
  cleanup()
  see('visible')
  vi.useRealTimers()
})

describe('what changed in a folder', () => {
  it('follows the files, whoever writes them', async () => {
    files = ['a.ts', 'b.ts']
    await wait(A_WHILE_MS)
    expect(screen.getByRole('button', { name: /b\.ts/ })).toBeTruthy()
  })

  it('shows a file’s newest change also when as many lines changed as before', async () => {
    fireEvent.click(screen.getByRole('button', { name: /a\.ts/ }))
    await wait(0)
    await vi.waitFor(() => expect(drawn).toEqual(['one']))
    after = 'two'
    await wait(A_WHILE_MS)
    expect(drawn).toEqual(['one', 'two'])
    await wait(A_WHILE_MS)
    expect(drawn).toEqual(['one', 'two'])
  })

  it('says so in a folder without Git, where it can’t know what changed', async () => {
    readChanges.mockImplementation(async () => ({ ok: true, data: { branch: null, base: null, files: [] } }))
    await wait(A_WHILE_MS)
    expect(screen.getByText('This folder isn’t a git repository, so its changes can’t be listed.')).toBeTruthy()
    expect(screen.queryByText('Nothing is changed yet.')).toBeNull()
  })

  it('asks git nothing while the window is hidden', async () => {
    see('hidden')
    const before = readChanges.mock.calls.length
    await wait(A_WHILE_MS * 3)
    expect(readChanges).toHaveBeenCalledTimes(before)
  })
})
