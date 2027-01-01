// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { HelperAsk } from '../../../../../shared/engine_api'
import { HelperAsks } from './helper_asks'

const permission = (id: string, what = 'npm test'): HelperAsk => ({ id, kind: 'permission', tool: 'Bash', what, why: null, detail: null, also: null, isCut: false })
const question = (over: object = {}): HelperAsk => ({ id: 'q', kind: 'question', questions: [{ question: 'Which?', header: '', isMany: false, options: [{ label: 'A', description: '' }, { label: 'B', description: '' }], ...over }] })
const onAnswer = vi.fn<(asked: string, answer: unknown) => Promise<string | null>>()
const drawn = (asks: HelperAsk[], canType = true) => <HelperAsks name="Tea-DD" asks={asks} canType={canType} onAnswer={onAnswer} />
// Drawn, and there long enough to have been read.
const shown = (...given: Parameters<typeof drawn>) => {
  const view = render(drawn(...given))
  vi.advanceTimersByTime(700)

  return view
}
const press = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })

beforeEach(() => {
  vi.useFakeTimers()
  onAnswer.mockReset().mockResolvedValue(null)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('what a helper asks', () => {
  it('draws nothing when nothing is asked', () => {
    expect(render(drawn([])).container.innerHTML).toBe('')
  })

  it('doesn’t take a second press for the next thing it asks', async () => {
    const { rerender } = shown([permission('a'), permission('b', 'rm -rf x')])
    expect(screen.getByText('and 1 more after this')).toBeTruthy()
    await press('Allow once')
    rerender(drawn([permission('b', 'rm -rf x')]))
    await press('Allow once')
    expect(onAnswer.mock.calls.map(([asked]) => asked)).toEqual(['a'])
    vi.advanceTimersByTime(700)
    await press('Allow once')
    expect(onAnswer.mock.calls.map(([asked]) => asked)).toEqual(['a', 'b'])
  })

  it('takes no press that was meant for what stood there before, or for nothing', async () => {
    const { rerender } = render(drawn([permission('a'), permission('b', 'rm -rf x')]))
    await press('Allow once')
    expect(onAnswer).not.toHaveBeenCalled()
    vi.advanceTimersByTime(700)
    rerender(drawn([permission('b', 'rm -rf x')]))
    await press('Allow once')
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('shows what else would go along with a command, open, and allows nothing it can’t show whole', () => {
    // The one extra that is harmless and common is said in words.
    const { unmount } = render(drawn([{ ...permission('a'), also: '{\n  "run_in_background": true\n}' } as HelperAsk]))
    expect(screen.getByText('It keeps running in the background.')).toBeTruthy()
    expect(screen.queryByText(/run_in_background/)).toBeNull()
    unmount()
    const second = render(drawn([{ ...permission('a'), also: '{"run_in_background": true, "dangerouslyDisableSandbox": true}' } as HelperAsk]))
    expect(screen.getByText(/run_in_background.*dangerouslyDisableSandbox/)).toBeTruthy()
    second.unmount()
    render(drawn([{ ...permission('a'), also: '{"dangerouslyDisableSandbox": true}', isCut: true } as HelperAsk]))
    expect(screen.getByText(/dangerouslyDisableSandbox/).closest('details')).toBeNull()
    expect((screen.getByRole('button', { name: 'Allow once' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Don’t allow' }) as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByText(/too long to show whole/)).toBeTruthy()
  })

  it('offers the box under it only where it would answer', () => {
    render(drawn([question(), permission('b')]))
    expect(screen.queryByText('Or type your own answer below.')).toBeNull()
    expect(screen.getByRole('textbox')).toBeTruthy()
  })

  it('says why an answer wasn’t taken', async () => {
    onAnswer.mockResolvedValue('It no longer waits for this.')
    shown([permission('a')])
    await press('Don’t allow')
    expect(screen.getByRole('alert').textContent).toBe('It no longer waits for this.')
  })

  it('folds what it would write, whole', () => {
    render(drawn([{ id: 'w', kind: 'permission', tool: 'Write', what: 'src/a.ts', why: null, detail: 'one\ntwo', also: null, isCut: false }]))
    expect(screen.getByText('It wants to change this file:')).toBeTruthy()
    expect(screen.getByText(/one\s+two/).closest('details')).toBeTruthy()
  })

  it('takes your own answer where no box is under it', async () => {
    shown([question()], false)
    const answer = () => screen.getByRole('button', { name: 'Answer' }) as HTMLButtonElement
    expect(answer().disabled).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'A' }))
    await act(async () => { fireEvent.input(screen.getByRole('textbox'), { target: { value: ' Neither ' } }) })
    await press('Answer')
    expect(onAnswer).toHaveBeenCalledWith('q', { kind: 'said', answers: ['Neither'] })
  })

  it('adds your own answer to the ones you ticked', async () => {
    shown([question({ isMany: true })])
    fireEvent.click(screen.getByRole('checkbox', { name: 'B' }))
    await act(async () => { fireEvent.input(screen.getByRole('textbox'), { target: { value: 'C' } }) })
    await press('Answer')
    expect(onAnswer).toHaveBeenCalledWith('q', { kind: 'said', answers: ['B, C'] })
  })
})
