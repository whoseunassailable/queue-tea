// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, cleanup, render } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHAT_HELPERS } from '../../../../../shared/chat'
import type { Answering, ChatHelper } from '../../../../../shared/chat'
import type { HelperJob } from '../../../../../shared/engine_api'
import { CalmContext } from '../../../../core/widgets/calm'
import { fakeEngine, helperJob } from '../../../../test_support'
import type { HelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { fakeScreen } from '../../../guild/test_support'
import type { FakeScreen } from '../../../guild/test_support'
import { helperNow } from '../../domain/helper_state'
import { HelperFace } from './helper_face'
import { HelpersColumn } from './helpers_column'

const TEA_WARE = CHAT_HELPERS.filter(id => id !== 'brewquest')
const RENDERER = join(__dirname, '../../../..')

let page: FakeScreen
beforeEach(() => {
  page = fakeScreen()
})
afterEach(() => {
  cleanup()
  page.restore()
  vi.restoreAllMocks()
})

const face = (id: ChatHelper, mood: Parameters<typeof HelperFace>[0]['mood'], size: number): string => {
  const { container, unmount } = render(<CalmContext.Provider value><HelperFace id={id} mood={mood} size={size} /></CalmContext.Provider>)
  const svg = container.querySelector('svg')!
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  const drawing = svg.innerHTML.replace(/P\d+-\d+/g, 'id')
  unmount()

  return drawing
}

// The realm's column of helpers, with one of them at a job.
const column = async (job: HelperJob | null = null, answering: Answering | null = null, isCalm = false) => {
  const jobs = { read: { load: { status: 'ready', data: [] } }, jobOf: (id: string) => (job?.helper === id ? job : null) } as unknown as HelperJobs
  const { container } = render(
    <div class="rm">
      <CalmContext.Provider value={isCalm}>
        <HelpersColumn engine={fakeEngine().engine} realm={{ key: 'a-000001', name: 'alpha' }} answering={answering} jobs={jobs} onCall={() => {}} onCopy={() => {}} onProblem={() => {}} />
      </CalmContext.Provider>
    </div>,
  )
  await act(async () => {})

  return [...container.querySelectorAll('.rw-helper')]
}
const at = (id: ChatHelper) => CHAT_HELPERS.indexOf(id)

const ASK: HelperJob['asks'] = [{ id: 'r1', kind: 'permission', tool: 'Bash', what: 'npm test', why: null, detail: null, also: null, isCut: false }]

// Every selector that gives its element this custom property.
const givers = (name: string): string[] => {
  const sheets = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry => (entry.isDirectory() ? sheets(join(folder, entry.name)) : entry.name.endsWith('.css') ? [join(folder, entry.name)] : []))
  const rules = sheets(RENDERER).flatMap(path => [...readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)])

  return rules.filter(([, , body]) => new RegExp(`(^|[;\\s])${name}\\s*:`).test(body!)).map(([, selector]) => selector!.trim())
}

describe('a helper in the realm', () => {
  it.each(CHAT_HELPERS)('%s looks different in each state it can be in, with motion off, in the column and in the chat', id => {
    const from = { answering: null, job: null, learningIn: null, now: 0 }
    const says = (text: string): Answering => ({ realm: 'alpha', from: id, text, doing: null })
    const moods = [from, { ...from, answering: says('') }, { ...from, answering: says('Two') }, { ...from, learningIn: id === 'tea-ch' ? 'alpha' : null }].map(one => helperNow(id, one).mood)
    const different = new Set(moods)

    expect(different.size).toBe(id === 'tea-ch' ? 4 : 3)
    for (const size of [48, 40]) expect(new Set([...different].map(mood => face(id, mood, size))).size).toBe(different.size)
  })

  it('draws each helper as a character of its own', () => {
    expect(new Set(CHAT_HELPERS.map(id => face(id, 'idle', 48))).size).toBe(CHAT_HELPERS.length)
  })

  it.each<[mood: string, over: Partial<HelperJob>, words: string]>([
    ['working', {}, 'Getting started'],
    ['asking', { asks: ASK }, 'Needs your answer'],
    ['done', { status: 'done', finished: Date.now() }, 'Done'],
    ['failed', { status: 'failed', finished: Date.now() }, 'Stuck'],
    ['stopped', { status: 'stopped', finished: Date.now() }, 'Stopped'],
  ])('looks %s when the words beside it say so', async (mood, over, words) => {
    const row = (await column(helperJob({ helper: 'tea-dd', ...over })))[at('tea-dd')]!

    expect(row.querySelector('svg')!.getAttribute('class')).toBe(`bot ${mood}`)
    expect(row.querySelector('.rw-name small')!.textContent).toContain(words)
    expect(row.querySelector('svg')!.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('has every piece of tea-ware in the column watch the pointer, on one loop, and none in Calm mode', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, width: 48, height: 48 } as DOMRect)
    const look = async (isCalm: boolean) => {
      const svgs = (await column(null, null, isCalm)).map(row => row.querySelector('svg')!)
      page.show(...svgs)
      await act(() => page.play(1))
      window.dispatchEvent(new MouseEvent('pointermove', { clientX: 900, clientY: 124 }))
      await act(() => page.play(60))
      const across = TEA_WARE.map(id => Number(/translate\((-?[\d.]+)/.exec(svgs[at(id)]!.querySelector('[data-part="pupil"]')!.getAttribute('transform')!)![1]))
      const loops = page.waiting()
      cleanup()

      return { across, loops }
    }
    const watching = await look(false)
    expect(watching.loops).toBe(1)
    for (const across of watching.across) expect(across).toBeGreaterThan(2)

    expect(await look(true)).toEqual({ across: TEA_WARE.map(() => 0), loops: 0 })
  })

  it('gives the mark beside an asking helper a colour, so its question shows', async () => {
    const mark = (await column(helperJob({ helper: 'tea-dd', asks: ASK })))[at('tea-dd')]!.querySelector('[data-mark="question"]')!
    const used = [...mark.outerHTML.matchAll(/var\((--[\w-]+)\)/g)].map(match => match[1]!)
    const missing = [...new Set(used)].filter(name => !givers(name).some(selector => mark.closest(selector) !== null))

    expect(used.length).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })
})
