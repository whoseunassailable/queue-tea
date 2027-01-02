// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { HelperJob } from '../../../../../shared/engine_api'
import { t } from '../../../../l10n/en'
import { helperJob } from '../../../../test_support'
import { HelperBench, helperDropped } from './helper_bench'

const MERGE = 'op-1'
const LEFT = `Left one.\n\`\`\`tea-concile-decisions\n${JSON.stringify([{ file: 'a.ts', question: 'Fade or blink?', source: 'Fades', target: 'Blinks', recommend: 'source', why: 'Never flash.' }])}\n\`\`\``
const job = (over: Partial<HelperJob>) => helperJob({ helper: 'tea-concile', merge: MERGE, ...over })

const show = (jobs: HelperJob[] = [], canSend = true) => {
  const onSend = vi.fn()
  render(<HelperBench jobs={jobs} mergeId={MERGE} open={['a.ts']} canSend={canSend} onSend={onSend} onStop={() => {}} onRetry={() => {}} onAnswer={async () => null} />)

  return onSend
}
const bot = () => screen.getByRole<HTMLButtonElement>('button', { name: t.branches.sendHelper('Tea-Concile') })

// What a drag carries from where it starts to where it is dropped.
const cargo = () => {
  const held = new Map<string, string>()

  return { effectAllowed: 'none', setData: (type: string, text: string) => void held.set(type, text), getData: (type: string) => held.get(type) ?? '' }
}

afterEach(cleanup)

describe('Tea-Concile on the bench', () => {
  it('can be picked up, and a drop then says who was carried', () => {
    show()
    const dataTransfer = cargo()
    fireEvent.dragStart(bot(), { dataTransfer })
    const drop = createEvent.drop(document.body, { dataTransfer }) as DragEvent

    expect(bot().draggable).toBe(true)
    expect(helperDropped(drop)).toBe('tea-concile')
    expect(dataTransfer.effectAllowed).toBe('copy')
  })

  it('goes to the merge when pressed', () => {
    const onSend = show()
    fireEvent.click(bot())

    expect(onSend).toHaveBeenCalledWith('tea-concile')
  })

  it.each<[why: string, jobs: HelperJob[], canSend: boolean]>([
    ['at work here', [job({})], true],
    ['at work on another merge', [job({ merge: 'op-2' })], true],
    ['not to be sent now', [], false],
  ])('can be neither pressed nor picked up while it is %s', (_, jobs, canSend) => {
    show(jobs, canSend)

    expect(bot().disabled).toBe(true)
    expect(bot().draggable).toBe(false)
  })

  it.each<[mood: string, over: Partial<HelperJob>, words: RegExp]>([
    ['working', { doing: { kind: 'editing', target: 'a.ts' } }, /Editing a\.ts/],
    ['asking', { asks: [{ id: 'r1', kind: 'permission', tool: 'Bash', what: 'git add a.ts', why: null, detail: null, also: null, isCut: false }] }, /Needs your answer/],
    ['asking', { status: 'done', reply: LEFT }, /left 1 choice for you/],
    ['done', { status: 'done', reply: 'Kept both.' }, /has finished/],
    ['failed', { status: 'failed', error: 'No disk.' }, /got stuck/],
    ['stopped', { status: 'stopped' }, /was stopped/],
  ])('looks %s when the words beside it say so', (mood, over, words) => {
    show([job(over)])

    expect(bot().querySelector('svg.bot')!.getAttribute('class')).toBe(`bot ${mood}`)
    expect(screen.getByRole('region', { name: t.branches.bench }).textContent).toMatch(words)
  })
})
