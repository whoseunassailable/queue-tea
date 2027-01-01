// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChatHelper, ChatMessage, ChatView, Minds } from '../../../../../shared/chat'
import type { EngineApi, Reply } from '../../../../../shared/engine_api'
import { fakeEngine } from '../../../../test_support'
import { useHelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { useChat } from '../state_management/use_chat'
import { ChatPane } from './chat_pane'

const drafts = new Map<string, string>()
const problems: string[] = []
const opened: string[] = []
const files: string[] = []
const notesOpened: string[] = []
const copied: string[] = []
let inHand: string | null = null
let isEmpty = false
let call: (helper: ChatHelper) => void = () => {}

const Host = ({ engine }: { engine: EngineApi }) => {
  const chat = useChat(engine, 'demo')
  const jobs = useHelperJobs(engine)
  const [calling, setCalling] = useState<{ helper: ChatHelper; key: number } | null>(null)
  call = helper => setCalling({ helper, key: Math.random() })

  return <ChatPane chat={chat} jobs={jobs} realm={{ key: 'demo', name: 'Demo' }} looking={{ questId: null, path: null }} onNewQuest={isEmpty ? () => opened.push('new') : null} calling={calling} onCalled={() => setCalling(null)} draft={drafts.get('demo') ?? ''} onDraft={text => drafts.set('demo', text)} onOpenQuest={id => opened.push(id)} onOpenFile={path => files.push(path)} onOpenNote={id => notesOpened.push(id)} onCopy={text => copied.push(text)} inHand={inHand} onWeb={() => {}} onProblem={message => problems.push(message)} />
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const message = (over: Partial<ChatMessage> & { id: string }): ChatMessage => ({ at: 0, from: 'brewquest', to: null, text: 'Hello', ...over })
const view = (over: Partial<ChatView> = {}): Reply<ChatView> => ({ ok: true, data: { messages: [], answering: null, waiting: [], resting: [], brains: [{ kind: 'local', model: 'gpt-oss:20b' }, { kind: 'claude' }, { kind: 'chatgpt' }], brain: null, ...over } })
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
  inHand = null
  for (const list of [problems, opened, files, notesOpened, copied]) list.length = 0
})
afterEach(cleanup)

describe('the realm’s chat', () => {
  it('starts with things to ask, and asks the one you press', async () => {
    const { engine } = await show({ readChat: async () => view({ brain: { kind: 'claude' } }) })
    expect(screen.getByRole('heading', { name: 'Hi, I’m BrewQuest. What shall we make of Demo today?' })).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'What should I do next?' })))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'What should I do next?', null)
  })

  it('leaves the rest of a wish to you', async () => {
    const { engine } = await show({ readChat: async () => view({ brain: { kind: 'claude' } }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Plan something new' })))
    expect(box().value).toBe('I want to ')
    expect(document.activeElement).toBe(box())
    expect(engine.sayInChat).not.toHaveBeenCalled()
  })

  it('asks about the quest in hand where there is one', async () => {
    inHand = 'Mend the gate'
    const { engine } = await show({ readChat: async () => view({ brain: { kind: 'claude' } }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Go on with “Mend the gate”' })))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'Where are we with “Mend the gate”, and what comes next?', null)
  })

  it('with nobody to answer, asks who should, and offers only what works without', async () => {
    const { engine } = await show()
    expect(screen.queryByRole('button', { name: 'Plan something new' })).toBeNull()
    await press(() => fireEvent.click(screen.getAllByRole('button', { name: 'Pick who answers' })[0]!))
    await press(() => fireEvent.click(screen.getByRole('menuitemradio', { name: /^ChatGPT/ })))
    expect(engine.pickBrain).toHaveBeenCalledWith('demo', { kind: 'chatgpt' })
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

  it('puts the rest, folded, under a card that waits for a yes', async () => {
    const quests = Array.from({ length: 6 }, (_, i) => ({ id: `q${i}`, title: `Quest ${i}`, state: i < 3 ? ('ready' as const) : ('waiting' as const), note: null }))
    const card = { id: 'k', action: { kind: 'start' as const, questIds: ['q0'] }, title: 'Start this quest', lines: [], state: 'waiting' as const, outcome: null }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', quests, card })] }) })
    const rest = screen.getByText('2 more can start · 3 wait')
    expect(rest.closest('details')?.open).toBe(false)
    expect(screen.getByRole('region', { name: 'Start this quest' }).compareDocumentPosition(rest) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('says what came of a card first, and what it was after that', async () => {
    const card = { id: 'k', action: { kind: 'start' as const, questIds: ['q0'] }, title: 'Start this quest', lines: ['Mend the gate'], state: 'done' as const, outcome: 'Mend the gate is running.' }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', card })] }) })
    expect(screen.getByText('Mend the gate is running.').compareDocumentPosition(screen.getByText('What it was')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('names the quest on the board that a step waits for', async () => {
    const step = { title: 'One', description: null, priority: 'mid' as const, criteria: [], points: null, waitsFor: [] as number[] }
    const steps = [{ ...step, after: ['a'], afterTitles: ['Weigh every basket'] }, { ...step, title: 'Two', waitsFor: [0], after: ['a', 'b'], afterTitles: ['Weigh every basket', 'Mend the gate'] }, { ...step, title: 'Three', after: ['a'] }]
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', card: { id: 'p', action: { kind: 'plan', title: 'P', goal: null, sagaId: null, steps }, title: 'Plan: P', lines: [], state: 'waiting', outcome: null } })] }) })
    expect(screen.getByText('After “Weigh every basket”')).toBeTruthy()
    expect(screen.getByText('After step 1, “Weigh every basket” and “Mend the gate”')).toBeTruthy()
    // One that was made before the names came along.
    expect(screen.getByText('After a quest on the board')).toBeTruthy()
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
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Answered by gone 7B' })))
    expect(screen.getByRole('menuitemradio', { name: /^gone 7B/ }).getAttribute('aria-checked')).toBe('true')
    await press(() => fireEvent.click(screen.getByRole('menuitemradio', { name: /^Claude Code/ })))
    expect(engine.pickBrain).toHaveBeenCalledWith('demo', { kind: 'claude' })
    expect(screen.queryByRole('menu')).toBeNull()
  })
})

describe('who can answer', () => {
  const open = async (minds: Partial<Minds> | null, over: Partial<ChatView> = {}) => {
    const found = { claude: 'ready', chatgpt: 'ready', local: 'ready', ...minds } as Minds
    const drawn = await show({ readMinds: async () => (minds === null ? { ok: false, error: { message: 'Couldn’t check.' } } : { ok: true, data: found }), readChat: async () => view(over) })
    await press(() => fireEvent.click(screen.getAllByRole('button', { name: /^(Answered by|Pick who answers)/ }).find(one => one.getAttribute('aria-haspopup') !== null)!))

    return drawn
  }

  it('says where the words go, before you pick', async () => {
    await open({})
    expect(screen.getByRole('menuitemradio', { name: /^Claude Code/ }).textContent).toContain('goes to Anthropic')
    expect(screen.getByRole('menuitemradio', { name: /^ChatGPT/ }).textContent).toContain('goes to OpenAI')
    expect(screen.getByText(/Nothing you say leaves it/)).toBeTruthy()
  })

  it('doesn’t let you pick one that is signed out, and gives the words to sign in', async () => {
    const { engine } = await open({ chatgpt: 'signedOut' })
    const gpt = screen.getByRole('menuitemradio', { name: /^ChatGPT/ })
    expect(gpt.getAttribute('aria-disabled')).toBe('true')
    await press(() => fireEvent.click(gpt))
    expect(engine.pickBrain).not.toHaveBeenCalled()
    await press(() => fireEvent.click(screen.getByRole('menuitem', { name: 'Copy the command' })))
    expect(copied).toEqual(['codex login'])
  })

  it('says what is wrong with the models on this computer, and checks again', async () => {
    const readMinds = vi.fn<EngineApi['readMinds']>().mockResolvedValue({ ok: true, data: { claude: 'missing', chatgpt: 'ready', local: 'stopped' } })
    await show({ readMinds, readChat: async () => view({ brains: [{ kind: 'claude' }, { kind: 'chatgpt' }] }) })
    await press(() => fireEvent.click(screen.getAllByRole('button', { name: /^(Answered by|Pick who answers)/ }).find(one => one.getAttribute('aria-haspopup') !== null)!))
    expect(screen.getByText(/Ollama isn’t running/)).toBeTruthy()
    expect(screen.getByText(/Claude Code isn’t installed/)).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('menuitem', { name: 'Check again' })))
    expect(readMinds).toHaveBeenCalledTimes(2)
  })

  it('still lets you pick when that couldn’t be checked', async () => {
    const { engine } = await open(null)
    await press(() => fireEvent.click(screen.getByRole('menuitemradio', { name: /^Claude Code/ })))
    expect(engine.pickBrain).toHaveBeenCalledWith('demo', { kind: 'claude' })
  })
})

describe('what an answer brings along', () => {
  it('asks back with answers to press, until something was said', async () => {
    const asked = message({ id: 'm1', text: 'Which format?', choices: ['HTML', 'PDF'] })
    const { engine, unmount } = await show({ readChat: async () => view({ messages: [asked] }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'PDF' })))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'PDF', null, expect.objectContaining({ isChoice: true, card: null }))
    unmount()
    await show({ readChat: async () => view({ messages: [asked, message({ id: 'm2', from: 'you', text: 'PDF' })] }) })
    expect(screen.queryByRole('button', { name: 'PDF' })).toBeNull()
    expect(screen.getByText('You chose PDF')).toBeTruthy()
  })

  it('opens the notes it is about', async () => {
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', notes: [{ id: 'n-1', title: 'Frost plan' }] })] }) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Open the note Frost plan' })))
    expect(notesOpened).toEqual(['n-1'])
  })

  const step = (title: string, over = {}) => ({ title, description: 'Compare two.', priority: 'mid' as const, criteria: ['One is chosen'], points: 2, waitsFor: [] as number[], after: [] as string[], ...over })
  const plan = (n: number) => ({ id: 'p', action: { kind: 'plan' as const, title: 'Voice input', goal: 'Hands free.', sagaId: null, steps: Array.from({ length: n }, (_, i) => step(`Step ${i + 1}`, i === 0 ? {} : { waitsFor: [i - 1] })) }, title: 'A plan for Voice input', lines: [], state: 'waiting' as const, outcome: null })

  it('shows a plan as steps, with what each waits for and when it is done', async () => {
    const { engine } = await show({ readChat: async () => view({ messages: [message({ id: 'm1', card: plan(3) })] }) })
    const card = within(screen.getByRole('region', { name: 'A plan for Voice input' }))
    expect(card.getByText('3 steps · 1 can start now')).toBeTruthy()
    expect(card.getByText('After step 2')).toBeTruthy()
    expect(card.getAllByText('One is chosen').length).toBeGreaterThan(0)
    await press(() => fireEvent.click(card.getByRole('button', { name: 'Add 3 quests' })))
    expect(engine.doCard).toHaveBeenCalledWith('demo', 'p', 'claude')
  })

  it('folds a long plan, and lets you say what should be different', async () => {
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', card: plan(9) })] }) })
    expect(screen.queryByText('Step 9')).toBeNull()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Show 4 more steps' })))
    expect(screen.getByText('Step 9')).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Change something' })))
    expect(document.activeElement).toBe(box())
    expect(box().placeholder).toBe('What should be different?')
  })

  it('shows a note as it will read, and an event with its real day', async () => {
    const note = { id: 'n', action: { kind: 'note' as const, title: 'Clean PC', body: 'Try **every** release.', folder: 'Inbox' }, title: 'Write the note Clean PC', lines: [], state: 'waiting' as const, outcome: null }
    const event = { id: 'e', action: { kind: 'event' as const, event: { title: 'Call Ana', when: { kind: 'timed' as const, start: '2027-01-08T14:00', end: '2027-01-08T14:30', zone: 'UTC' }, place: 'Porto', notes: null } }, title: 'Put Call Ana in the calendar', lines: [], state: 'waiting' as const, outcome: null }
    await show({ readChat: async () => view({ messages: [message({ id: 'm1', card: note }), message({ id: 'm2', card: event })] }) })
    expect(screen.getByText('every').tagName).toBe('STRONG')
    expect(screen.getByRole('button', { name: 'Save note' })).toBeTruthy()
    const day = within(screen.getByRole('region', { name: 'Put Call Ana in the calendar' }))
    expect(day.getByText('Fri 8 Jan · 14:00–14:30')).toBeTruthy()
    expect(day.getByText('Porto')).toBeTruthy()
    expect(day.getByRole('button', { name: 'Add to calendar' })).toBeTruthy()
  })

  it('says over the box who hears the words, and what the box is for', async () => {
    await show({ readChat: async () => view({ brain: { kind: 'claude' } }) })
    expect(box().placeholder).toBe('Say anything, or @ a helper')
  })

  it('reads ahead once you begin to write, and once only', async () => {
    const warmChat = vi.fn<EngineApi['warmChat']>(async () => ({ ok: true, data: null }))
    await show({ warmChat })
    expect(warmChat).not.toHaveBeenCalled()
    await type('w')
    await type('wh')
    expect(warmChat).toHaveBeenCalledTimes(1)
  })
})
