// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage, ChatView } from '../../../../../shared/chat'
import type { EngineApi, HelperJob, Reply } from '../../../../../shared/engine_api'
import { fakeEngine, helperJob } from '../../../../test_support'
import { useHelperJobs } from '../../../guild/presentation/state_management/helper_jobs'
import { useChat } from '../state_management/use_chat'
import { ChatPane } from './chat_pane'

const files: [string, string | null][] = []
const Host = ({ engine }: { engine: EngineApi }) => {
  const chat = useChat(engine, 'demo')
  const jobs = useHelperJobs(engine)

  return <ChatPane chat={chat} jobs={jobs} realm={{ key: 'demo', name: 'Demo' }} looking={{ questId: null, path: 'src/a.ts' }} onNewQuest={null} calling={null} onCalled={() => {}} draft="" onDraft={() => {}} onOpenQuest={() => {}} onOpenFile={(path, folder) => files.push([path, folder])} onOpenNote={() => {}} onCopy={() => {}} inHand={null} onWeb={() => {}} onProblem={() => {}} />
}
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
// What a helper asks takes a press only once it could have been read.
const read = () => { const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 1_000) }
const press = async (element: HTMLElement) => {
  fireEvent.click(element)
  await settle()
}
const message = (over: Partial<ChatMessage> & { id: string }): ChatMessage => ({ at: 0, from: 'brewquest', to: null, text: 'Hello', ...over })
const show = async (over: Partial<ChatView> = {}, jobs: HelperJob[] = []) => {
  const view: Reply<ChatView> = { ok: true, data: { messages: [], answering: null, waiting: [], resting: [], brains: [{ kind: 'claude' }], brain: null, ...over } }
  const fake = fakeEngine({ readChat: async () => view, readHelpers: async () => ({ ok: true, data: jobs }) })
  render(<Host engine={fake.engine} />)
  await settle()

  return fake
}
const job = (over: Partial<HelperJob> = {}) => helperJob({ realm: 'demo', helper: 'tea-dd', started: Date.now() - 180_000, steps: 12, ...over })
const box = () => screen.getByRole('textbox', { name: 'Message to the realm’s helpers' })
const send = async (text: string) => {
  fireEvent.input(box(), { target: { value: text } })
  await press(screen.getByRole('button', { name: 'Send' }))
}
const permission = { id: 'r1', kind: 'permission' as const, tool: 'Bash', what: 'npm install left-pad', why: 'Install the package', detail: null, also: null, isCut: false }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  files.length = 0
})

describe('a helper at work', () => {
  it('shows what it does now, how far it is, and can be stopped', async () => {
    const { engine } = await show({}, [job({ doing: { kind: 'reading', target: 'timer.ts' }, did: [{ kind: 'reading', target: 'timer.ts' }], said: 'I found the cause.' })])
    const work = screen.getByRole('group', { name: 'Tea-DD at work' })
    for (const words of ['Reading timer.ts…', '12 steps · 3 min', 'I found the cause.']) expect(within(work).getByText(words)).toBeTruthy()
    await press(within(work).getByRole('button', { name: 'Stop Tea-DD' }))
    expect(engine.stopHelper).toHaveBeenCalledWith('tea-dd')
  })

  it('is not shown from another realm, or for a merge', async () => {
    await show({}, [job({ realm: 'other' }), job({ helper: 'tea-concile', merge: 'm' })])
    expect(screen.queryByRole('group', { name: /at work/ })).toBeNull()
  })

  it('asks for leave with all it would run, and hands on what was pressed', async () => {
    const { engine } = await show({}, [job({ asks: [permission] })])
    const ask = screen.getByRole('group', { name: 'Tea-DD asks for permission' })
    read()
    expect(within(ask).getByText('npm install left-pad')).toBeTruthy()
    expect(within(ask).getByText('Install the package')).toBeTruthy()
    await press(within(ask).getByRole('button', { name: 'Allow once' }))
    expect(engine.answerHelper).toHaveBeenCalledWith('tea-dd', 'r1', { kind: 'allow' })
    await press(within(ask).getByRole('button', { name: 'Don’t allow' }))
    expect(engine.answerHelper).toHaveBeenLastCalledWith('tea-dd', 'r1', { kind: 'deny' })
  })

  it('asks its own questions with the choices it gave, and sends when each has one', async () => {
    const questions = [{ question: 'Which runner?', header: 'Runner', isMany: false, options: [{ label: 'Vitest', description: 'It is here' }, { label: 'Jest', description: '' }] }, { question: 'What else?', header: '', isMany: true, options: [{ label: 'Lint', description: '' }, { label: 'Types', description: '' }] }]
    const { engine } = await show({}, [job({ asks: [{ id: 'r2', kind: 'question', questions }] })])
    const answer = screen.getByRole('button', { name: 'Answer' }) as HTMLButtonElement
    expect(answer.disabled).toBe(true)
    read()
    await press(screen.getByRole('radio', { name: /Vitest/ }))
    await press(screen.getByRole('checkbox', { name: 'Lint' }))
    await press(screen.getByRole('checkbox', { name: 'Types' }))
    await press(answer)
    expect(engine.answerHelper).toHaveBeenCalledWith('tea-dd', 'r2', { kind: 'said', answers: ['Vitest', 'Lint, Types'] })
  })

  it('sends a single question’s choice at once', async () => {
    const { engine } = await show({}, [job({ asks: [{ id: 'r3', kind: 'question', questions: [{ question: 'Which?', header: '', isMany: false, options: [{ label: 'A', description: 'First' }, { label: 'B', description: '' }] }] }] })])
    read()
    await press(screen.getByRole('button', { name: /^A ?First/ }))
    expect(engine.answerHelper).toHaveBeenCalledWith('tea-dd', 'r3', { kind: 'said', answers: ['A'] })
  })
})

describe('who the words go to', () => {
  it('is the helper who spoke last, until that is turned off', async () => {
    const { engine } = await show({ messages: [message({ id: 'm1', from: 'tea-dd' })], resting: ['tea-dd'] })
    expect(screen.getByText('To Tea-DD')).toBeTruthy()
    expect(screen.getByText(/goes on with its Claude Code session/)).toBeTruthy()
    await send('Why?')
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'Why?', 'tea-dd', { looking: { questId: null, path: 'src/a.ts' }, card: null })
    await press(screen.getByRole('button', { name: 'Talk to BrewQuest instead' }))
    await send('And you?')
    expect(engine.sayInChat).toHaveBeenLastCalledWith('demo', 'And you?', 'brewquest', expect.anything())
  })

  it('is the one it names, with what that means', async () => {
    await show({ messages: [message({ id: 'm1', from: 'tea-dd' })], resting: ['mocha-mockup'] })
    fireEvent.input(box(), { target: { value: '@Mocha Mockup draw it' } })
    await settle()
    expect(screen.queryByText('To Tea-DD')).toBeNull()
    expect(screen.getByText('To Mocha Mockup')).toBeTruthy()
    expect(screen.getByText(/It can change files/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Talk to BrewQuest instead' })).toBeNull()
  })

  it('is always said, BrewQuest when it is nobody else', async () => {
    await show()
    expect(screen.getByText('To BrewQuest')).toBeTruthy()
  })

  it('says what words do while a helper asks', async () => {
    const question = { question: 'Which?', header: '', isMany: false, options: [] }
    for (const [asks, words] of [[[permission], /^Press a button above/], [[{ id: 'q', kind: 'question', questions: [question] }], /^This answers its question/], [[{ id: 'q', kind: 'question', questions: [question, question] }], /^Answer in the card above/]] as [HelperJob['asks'], RegExp][]) {
      await show({}, [job({ asks, unread: 1 })])
      expect(screen.getByText(words)).toBeTruthy()
      expect(screen.getByText('Reads your message once you have answered.')).toBeTruthy()
      cleanup()
    }
  })

  it('sends along which card was on the screen', async () => {
    const card = { id: 'k', action: { kind: 'remember' as const, text: 'x' }, title: 'T', lines: ['x'], state: 'waiting' as const, outcome: null }
    const { engine } = await show({ messages: [message({ id: 'm1', card })] })
    await send('yes')
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'yes', null, expect.objectContaining({ card: 'k' }))
  })

  it('takes what a start would run on along with a typed yes', async () => {
    const card = { id: 'k', action: { kind: 'start' as const, questIds: ['q'] }, title: 'Start this quest', lines: ['Q'], state: 'waiting' as const, outcome: null }
    const { engine } = await show({ messages: [message({ id: 'm1', card })] })
    fireEvent.change(screen.getByLabelText('Run on'), { target: { value: 'codex' } })
    await settle()
    await send('yes')
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'yes', null, expect.objectContaining({ on: 'codex' }))
  })
})

describe('talking on while one answers', () => {
  it('can be sent, waits in view and can be taken back', async () => {
    const { engine } = await show({ answering: { realm: 'demo', from: 'brewquest', text: '', doing: 'thinking' }, waiting: [{ id: 'w1', text: 'And then?', to: 'brewquest' }] })
    await send('More')
    expect(engine.sayInChat).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy()
    const waiting = screen.getByText('And then?').closest('li')!
    expect(within(waiting).getByText('Waits its turn')).toBeTruthy()
    await press(within(waiting).getByRole('button', { name: 'Take back: And then?' }))
    expect(engine.takeBack).toHaveBeenCalledWith('demo', 'w1')
  })
})

describe('what a helper did', () => {
  const ended = { order: 'Test it', status: 'done' as const, steps: 9, did: [{ kind: 'reading' as const, target: 'a.ts' }], changed: ['src/a.spec.ts'], started: 0, finished: 240_000, canGoOn: true, folder: '/p/tree' }

  it('stands under its answer, with the files it changed', async () => {
    await show({ messages: [message({ id: 'm1', from: 'tea-dd', text: 'Three tests.', job: ended })] })
    expect(screen.getByText('9 steps · 4 min')).toBeTruthy()
    await press(screen.getByRole('button', { name: 'a.spec.ts' }))
    expect(files).toEqual([['src/a.spec.ts', '/p/tree']])
  })

  it('can go on when it was stopped, and only from the last one', async () => {
    const { engine } = await show({ messages: [message({ id: 'm1', from: 'tea-dd', job: { ...ended, status: 'stopped' } }), message({ id: 'm2', from: 'tea-dd', job: { ...ended, status: 'stopped' } })], resting: ['tea-dd'] })
    await press(screen.getByRole('button', { name: 'Go on' }))
    expect(engine.sayInChat).toHaveBeenCalledWith('demo', 'Go on from where you stopped.', 'tea-dd')
  })
})

it('names a card’s button after what it does', async () => {
  const of = (id: string, action: NonNullable<ChatMessage['card']>['action']) => message({ id, card: { id, action, title: id, lines: [], state: 'waiting', outcome: null } })
  await show({ messages: [of('a', { kind: 'send', helper: 'tea-dd', order: 'x' }), of('b', { kind: 'edit', questId: 'q', title: 'x' }), of('c', { kind: 'remember', text: 'x' })] })
  for (const name of ['Send Tea-DD', 'Change it', 'Remember']) expect(screen.getByRole('button', { name })).toBeTruthy()
})

it('shows a diagram a helper drew, once it has finished writing', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  await show({ messages: [message({ id: 'm1', text: '```mermaid\ngraph TD; A-->B\n```' })] })
  expect(document.querySelector('.dgm')).not.toBeNull()
  vi.unstubAllGlobals()
})
