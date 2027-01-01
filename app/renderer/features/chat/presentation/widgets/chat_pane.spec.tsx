// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChatHelper, ChatMessage, ChatView } from '../../../../../shared/chat'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { fakeEngine } from '../../../../test_support'
import { useHelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { useChat } from '../state_management/use_chat'
import { ChatPane } from './chat_pane'

const drafts = new Map<string, string>()
const problems: string[] = []
const opened: string[] = []
const files: string[] = []
let isEmpty = false
let call: (helper: ChatHelper) => void = () => {}

const Host = ({ engine }: { engine: EngineApi }) => {
  const chat = useChat(engine, 'demo')
  const jobs = useHelperJobs(engine)
  const [calling, setCalling] = useState<{ helper: ChatHelper; key: number } | null>(null)
  call = helper => setCalling({ helper, key: Math.random() })

  return <ChatPane chat={chat} jobs={jobs} realm={{ key: 'demo', name: 'Demo' }} looking={{ questId: null, path: null }} onNewQuest={isEmpty ? () => opened.push('new') : null} calling={calling} onCalled={() => setCalling(null)} draft={drafts.get('demo') ?? ''} onDraft={text => drafts.set('demo', text)} onOpenQuest={id => opened.push(id)} onOpenFile={path => files.push(path)} onWeb={() => {}} onProblem={message => problems.push(message)} />
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const message = (over: Partial<ChatMessage> & { id: string }): ChatMessage => ({ at: 0, from: 'brewquest', to: null, text: 'Hello', ...over })
const view = (over: Partial<ChatView> = {}): Reply<ChatView> => ({ ok: true, data: { messages: [], answering: null, waiting: [], resting: [], brains: [{ kind: 'local', model: 'gpt-oss:20b' }, { kind: 'claude' }], brain: null, ...over } })
const show = async (over: Partial<EngineApi> = {}) => {
  const fake = fakeEngine(over)
  const drawn = render(<Host engine={fake.engine} />)
  await settle()

  return { ...fake, ...drawn }
}
const box = () => screen.getByRole('textbox', { name: 'Message to the realm’s helpers' }) as HTMLTextAreaElement
const type = (text: string) => press(() => fireEvent.input(box(), { target: { value: text } }))

beforeEach(() => {
  isEmpty = false
  drafts.clear()
  for (const list of [problems, opened, files]) list.length = 0
})
afterEach(cleanup)

describe('the realm’s chat', () => {
  it('starts with words to try, and says the one you press', async () => {
    const { engine } = await show()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'What can start?' })))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'What can start?', null)
  })

  it('offers to add the first quest where there is none, and asks nothing about quests', async () => {
    isEmpty = true
    await show()
    expect(screen.queryByRole('button', { name: 'What can start?' })).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'New quest' })))
    expect(opened).toEqual(['new'])
  })

  it('asks again what wasn’t answered, with the same words', async () => {
    const asked = [message({ id: 'm1', from: 'you', text: '@Tea-DD what is risky?' }), message({ id: 'm2', from: 'tea-dd', text: 'No answer came.', isFailed: true })]
    const { engine } = await show({ readChat: async () => view({ messages: asked }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', '@Tea-DD what is risky?', null)
  })

  it('offers that for the last answer only', async () => {
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', from: 'you' }), message({ id: 'm2', isFailed: true }), message({ id: 'm3', from: 'you' }), message({ id: 'm4' })] }) })
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('lists beside a card only the quests the card doesn’t name', async () => {
    const quests = ['a', 'b'].map(id => ({ id, title: `Quest ${id}`, state: 'ready' as const, note: null }))
    const card = { id: 'c', action: { kind: 'start' as const, questIds: ['a'] }, title: 'Start 1 quest', lines: ['Quest a'], state: 'waiting' as const, outcome: null }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', quests, card })] }) })
    expect(screen.getAllByRole('button', { name: /^Quest/ }).map(one => one.textContent)).toEqual(['Quest b'])
  })

  it('folds a long list of quests, and shows the rest when asked', async () => {
    const quests = Array.from({ length: 23 }, (_, i) => ({ id: `q${i}`, title: `Quest ${i}`, state: 'ready' as const, note: null }))
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', quests }), message({ id: 'm2', quests: quests.slice(0, 9) })] }) })
    const [long, short] = screen.getAllByRole('list').filter(list => list.className === 'chat-quests')
    expect(within(long!).getAllByRole('listitem')).toHaveLength(8)
    expect(within(short!).getAllByRole('listitem')).toHaveLength(9)
    expect(document.activeElement).toBe(document.body)
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Show 15 more' })))
    expect(within(long!).getAllByRole('listitem')).toHaveLength(23)
    expect(document.activeElement).toBe(within(long!).getByRole('button', { name: 'Quest 8' }))
    expect(screen.queryByRole('button', { name: /^Show \d+ more/ })).toBeNull()
  })

  it('shows only a few over a card that waits for a yes', async () => {
    const quests = Array.from({ length: 6 }, (_, i) => ({ id: `q${i}`, title: `Quest ${i}`, state: 'ready' as const, note: null }))
    const card = { id: 'k', action: { kind: 'start' as const, questIds: ['q0'] }, title: 'Start this quest', lines: [], state: 'waiting' as const, outcome: null }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', quests, card })] }) })
    expect(screen.getByRole('button', { name: 'Show 2 more' })).toBeTruthy()
  })

  it('says why it can’t be read, and reads again when asked', async () => {
    const readChat = vi.fn<EngineApi['readChat']>().mockResolvedValueOnce({ ok: false, error: { message: 'The chat file is damaged.' } }).mockResolvedValue(view({ messages: [message({ id: 'm1', text: 'Back again' })] }))
    await show({ readChat })
    expect(screen.getByText('The chat file is damaged.')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
    expect(screen.getByText('Back again')).toBeTruthy()
  })

  it('sends with Enter and empties the box; Shift+Enter and an empty box send nothing', async () => {
    const { engine } = await show()
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    await type('start the parser')
    await press(() => fireEvent.keyDown(box(), { key: 'Enter', shiftKey: true }))
    expect(engine.sayInChat).not.toHaveBeenCalled()
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'start the parser', null, expect.anything())
    expect(box().value).toBe('')
  })

  it('puts words that weren’t taken back in the box, with the reason', async () => {
    await show({ sayInChat: async () => ({ ok: false, error: { message: 'Wait for the answer first.' } }) })
    await type('and then?')
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    expect(box().value).toBe('and then?')
    expect(screen.getByRole('alert').textContent).toBe('Wait for the answer first.')
  })

  it('refuses words that are too long before they are sent', async () => {
    const { engine } = await show()
    await type('a'.repeat(4_001))
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Send' })))
    expect(engine.sayInChat).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('Keep it under 4,000 characters.')
  })

  it('a helper picked at the side is named first, in place of another, and what you typed stays', async () => {
    await show()
    await type('check the parser')
    await press(() => call('tea-dd'))
    expect(box().value).toBe('@Tea-DD check the parser')
    expect(document.activeElement).toBe(box())
    await press(() => call('mocha-mockup'))
    expect(box().value).toBe('@Mocha Mockup check the parser')
  })

  it('a key pressed at once after picking a helper lands behind its name', async () => {
    await show()
    act(() => call('tea-dd'))
    const area = box()
    area.setRangeText('h', area.selectionStart, area.selectionEnd, 'end')
    fireEvent.input(area)
    await settle()
    expect(area.value).toBe('@Tea-DD h')
    expect(area.selectionStart).toBe(9)
  })

  it('keeps unsent words while you look elsewhere', async () => {
    const { unmount } = await show()
    await type('half a thought')
    unmount()
    await show()
    expect(box().value).toBe('half a thought')
  })

  it.each([
    ['weren’t taken are back in the box', { ok: false as const, error: { message: 'Wait for the answer first.' } }, 'and then?'],
    ['were taken are gone from the box', { ok: true as const, data: null }, ''],
  ])('words on their way when you looked elsewhere, that %s when you return', async (_, reply, left) => {
    let answer: () => void = () => {}
    const { unmount } = await show({ sayInChat: () => new Promise(done => { answer = () => done(reply) }) })
    await type('and then?')
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    unmount()
    await press(() => answer())
    await show()
    expect(box().value).toBe(left)
  })

  it('@ lists the helpers, by keys too, and Esc closes the list', async () => {
    const { engine } = await show()
    await type('@tea-c')
    expect(within(screen.getByRole('listbox', { name: 'Helpers' })).getAllByRole('option').map(one => one.textContent)).toEqual(['Tea-ch', 'Tea-cide', 'Tea-Concile'])
    await press(() => fireEvent.keyDown(box(), { key: 'ArrowDown' }))
    await press(() => fireEvent.keyDown(box(), { key: 'Enter' }))
    expect(box().value).toBe('@Tea-cide ')
    expect(engine.sayInChat).not.toHaveBeenCalled()
    await type('@tea')
    await press(() => fireEvent.keyDown(box(), { key: 'Escape' }))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('shows an answer as it is written, and Stop ends it', async () => {
    const { engine, tellAnswering } = await show()
    await press(() => tellAnswering('elsewhere', { realm: 'elsewhere', from: 'tea-dd', text: 'Not here', doing: null }))
    expect(screen.queryByText('Not here')).toBeNull()
    await press(() => tellAnswering('demo', { realm: 'demo', from: 'tea-dd', text: 'Three **tests**', doing: 'reading src/a.ts' }))
    expect(screen.getByText('tests').tagName).toBe('STRONG')
    expect(screen.getByText('reading src/a.ts…')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Stop' })))
    expect(engine.stopAnswer).toHaveBeenCalledWith('demo')
  })

  it('lists quests with why they wait, and opens the one you press', async () => {
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', quests: [{ id: 'q-1', title: 'Paint the door', state: 'waiting', note: 'After Mend the gate' }] })] }) })
    expect(screen.getByText('Waiting')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /Paint the door/ })))
    expect(opened).toEqual(['q-1'])
  })

  it('a card does nothing until you press it, and starts on what you picked', async () => {
    const card = { id: 'c-1', action: { kind: 'start' as const, questIds: ['q-1'] }, title: 'Start 1 quest', lines: ['Mend the gate'], note: 'It keeps its branch.', state: 'waiting' as const, outcome: null }
    const { engine } = await show({ readChat: async () => view({ messages: [message({ id: 'm1', card })] }) })
    expect(engine.doCard).not.toHaveBeenCalled()
    expect(within(screen.getByRole('region', { name: 'Start 1 quest' })).getAllByRole('listitem').map(line => line.textContent)).toEqual(['Mend the gate'])
    expect(screen.getByText('It keeps its branch.')).toBeTruthy()
    await press(() => fireEvent.change(screen.getByRole('combobox', { name: 'Run on' }), { target: { value: 'local:gpt-oss:20b' } }))
    expect(screen.getByText(/Start one at a time/)).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Start' })))
    expect(engine.doCard).toHaveBeenCalledWith('demo', 'c-1', { local: 'gpt-oss:20b' })
  })

  it('a card that is done says so and can’t be pressed again', async () => {
    const card = { id: 'c-1', action: { kind: 'putBack' as const, questIds: ['q-1'] }, title: 'Put it back', lines: ['Mend the gate'], note: 'It keeps its branch.', state: 'failed' as const, outcome: 'It is finished already.' }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', card })] }) })
    expect(screen.getByRole('alert').textContent).toBe('It is finished already.')
    expect(screen.queryByRole('button', { name: 'Do it' })).toBeNull()
  })

  it('opens a file an answer asks for once, and not one from before', async () => {
    let messages = [message({ id: 'm1', open: 'old.ts' })]
    const { tellChat } = await show({ readChat: async () => view({ messages }) })
    expect(files).toEqual([])
    messages = [...messages, message({ id: 'm2', open: 'src/new.ts' })]
    await press(() => tellChat('demo'))
    await press(() => tellChat('demo'))
    expect(files).toEqual(['src/new.ts'])
  })

  it('changes who answers, and shows a picked model Ollama no longer lists', async () => {
    const { engine } = await show({ readChat: async () => view({ brain: { kind: 'local', model: 'gone:7b' } }) })
    const pick = screen.getByRole('combobox', { name: 'Answers by' }) as HTMLSelectElement
    expect(pick.value).toBe('local:gone:7b')
    await press(() => fireEvent.change(pick, { target: { value: 'claude' } }))
    expect(engine.pickBrain).toHaveBeenCalledWith('demo', { kind: 'claude' })
  })
})
