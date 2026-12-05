import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'

import { emptyCheckpoint } from '../../hooks/shared/checkpoints/domain/services/checkpoints'
import { emptyRecord, projectKey, recordPath } from '../../hooks/shared/records/data/datasources/record_source'
import { TERMINAL_LINE } from '../../hooks/shared/sessions/data/datasources/session_source'
import { HELP_COMMANDS } from '../../hooks/app/menu/help_view'
import { GUARD_TEXT, PROPOSAL_TEXT } from '../../hooks/features/commit_guard/presentation/constants/commit_guard_text'
import { PROFILE_TEXT } from '../../hooks/features/tasks/presentation/constants/tasks_text'
import type { HelperId, MenuView, ProjectRecord } from '../../types'
import { answerHost, makeTask, memoryHost } from '../helpers'
import type { Run } from '../helpers'

const FILE = recordPath('/h', projectKey('/p'))
const OID = '# branch.oid 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b'
const CLEAN = [OID, '# branch.head main', '# branch.upstream origin/main', '# branch.ab +0 -0', ''].join('\n')
const DIRTY = [OID, '# branch.head main', '# branch.upstream origin/main', '# branch.ab +2 -0', '? a', '? b', '? c', ''].join('\n')
const SURFACES = ['terminal', 'desktop'] as const
const PANE = {
  plugin: 'queue-tea',
  component: 'Pane',
  requestId: 'queue-tea',
  props: {
    title: 'Queue-tea · p',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const
const BAND = {
  plugin: 'queue-tea',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 60, scroll: { offset: 0, bodyRows: 12 }, view: {} },
} as const
const COMMAND = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } } as const
const usage = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

// Everything beneath the plugin a session start needs, then the start.
const startSession = async (
  $: Engine,
  on: On,
  options: {
    file?: string
    others?: Record<string, string>
    status?: string
    git?: Record<string, Run>
    reply?: string
    tokens?: number
    // Set, a prompt the plugin submits does not enter, for this reason.
    drop?: string
    // Files the engine refuses to open.
    refused?: string[]
  } = {},
) => {
  const mem = memoryHost({
    files: { ...options.others, ...(options.file === undefined ? {} : { [FILE]: options.file }) },
    git: {
      'git rev-parse --show-toplevel': { stdout: '/p\n' },
      'date +%z': { stdout: '+0200\n' },
      // Where the session's terminal is, read at its first beat.
      [`sh -c ${TERMINAL_LINE}`]: { stdout: 'Apple_Terminal\nttys001\n' },
      'git rev-parse --is-inside-work-tree': { stdout: 'true\n' },
      ...(options.status === 'missing' ? {} : { 'git status --porcelain=v2 --branch': { stdout: options.status ?? CLEAN } }),
      'git branch --format=%(refname:short)': { stdout: 'main\n' },
      ...options.git,
    },
  })
  const seen = {
    toasts: [] as string[],
    submits: [] as string[],
    prompts: [] as { text: string; origin: unknown }[],
    clears: 0,
    forks: 0,
    commands: [] as string[],
    tools: [] as string[],
    logs: [] as string[],
    opens: [] as unknown[],
    closes: [] as string[],
    statuses: [] as (string | undefined)[],
  }
  const clock = mock.clock(on, { now: Date.parse('2026-10-21T07:12:00Z') })
  mock.env(on, { HOME: '/h' })
  on('prompt.submit', (_, e) => {
    seen.submits.push(e.text)
    seen.prompts.push({ text: e.text, origin: e.origin })

    return options.drop === undefined ? { text: e.text } : { drop: options.drop }
  })
  on('command.run', (_, e) => {
    if (e.command === 'clear') seen.clears += 1

    return { text: '' }
  })
  answerHost(on, mem, { refused: options.refused })
  on('session.cwd', () => ({ value: '/p' }))
  on('tool.register', (_, e) => {
    seen.tools.push(e.name)

    return { value: { tool: `mcp__queue-tea__${e.name}` } }
  })
  on('command.register', (_, e) => {
    seen.commands.push(e.name)

    return { value: { command: e.name } }
  })
  on('session.usage', () => ({
    value: { context: { tokens: options.tokens ?? 1000, window: 1_000_000 }, rateLimits: [] } as never,
  }))
  on('turn.complete', () => ({ text: '', reason: 'end_turn', category: null, explanation: null }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('ui.open', (_, e) => {
    seen.opens.push(e)

    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    seen.closes.push(e.id)

    return { value: undefined }
  })
  on('ui.status', (_, e) => {
    seen.statuses.push(e.text)

    return { value: undefined }
  })
  on('ui.log', (_, e) => {
    seen.logs.push(e.text)

    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    seen.toasts.push(e.text)

    return { value: undefined }
  })
  on('model.fork', () => {
    seen.forks += 1
    const reply = options.reply

    return {
      value:
        reply === undefined
          ? ({ isAnswered: false, reason: 'api-error', status: 500, error: 'server_error', usage } as const)
          : { isAnswered: true as const, text: reply, usage },
    }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/p', surface: 'terminal', isInteractive: true })

  await clock.settle()

  return { mem, seen, clock }
}

const record = (over: Partial<ProjectRecord> = {}) => JSON.stringify({ ...emptyRecord('p', '/p'), ...over })

// The menu pane on one of its views, reached the way Rohan reaches it: back
// to the list when a view shows, then the view's entry.
const mountView = async ($: Engine, surface: (typeof SURFACES)[number], view: MenuView) => {
  const ui = await $.ui.mount({ ...PANE, surface })
  if ((await ui.find({ key: 'menu:back' })) !== undefined) await ui.press({ key: 'menu:back' })
  if (view !== 'menu') await ui.press({ key: `menu:${view}` })

  return ui
}

test('loading shows the turning character and Reading your queue…', async $ => {
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /Reading your queue…/ }))?.text).toMatch(/^[◐◓◑◒] Reading your queue…$/)
    await ui.unmount()
  }
})

test('empty shows the empty line', async ($, on) => {
  await startSession($, on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect(
      await ui.find({ type: 'Text', text: "Nothing queued yet. Tell me what you're working on and it becomes the first task." }),
    ).toBeDefined()
    await ui.unmount()
  }
})

test("failed shows Couldn't read your task record and Try again", async ($, on) => {
  await startSession($, on, { file: '{bad' })
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect(await ui.find({ type: 'Text', text: "Couldn't read your task record" })).toBeDefined()
    expect(await ui.find({ key: 'retry' })).toBeDefined()
    await ui.unmount()
  }
})

test('a broken record says why, and the last good copy brings the queue back', async ($, on) => {
  const task = makeTask({ title: 'Kept in the copy', priority: 'high' })
  const { mem, seen } = await startSession($, on, { file: '{bad', others: { [`${FILE}.bak`]: record({ tasks: [task] }) } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: "It isn't valid JSON (line 1, column 2)." })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^It is left as it is\. Use the last good copy, try again, or look/ })).toBeDefined()
  await ui.press({ key: 'restore' })

  expect(mem.files.get(FILE)).toBe(record({ tasks: [task] }))
  expect([...mem.files.keys()].some(path => path.startsWith(`${FILE}.broken-`))).toBe(true)
  expect(seen.toasts.some(t => t.startsWith('Queue-tea: back to the last good copy.'))).toBe(true)
  expect(await ui.find({ type: 'Text', text: "Couldn't read your task record" })).toBeUndefined()
  await ui.unmount()
})

test('a newer Queue-tea’s record says to update, with no copy to go back to', async ($, on) => {
  const newer = JSON.stringify({ ...emptyRecord('p', '/p'), version: 3 })
  await startSession($, on, { file: newer, others: { [`${FILE}.bak`]: record() } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /newer Queue-tea \(record version 3\); update Queue-tea to read it\.$/ })).toBeDefined()
  expect(await ui.find({ key: 'restore' })).toBeUndefined()
  expect(await ui.find({ key: 'retry' })).toBeDefined()
  await ui.unmount()
})

// A current task with the old step log: many steps, each with long output.
const oldLog = (steps: number, outputChars: number) => Array.from({ length: steps }, (_, i) => ({
  id: `old-${i}`, at: `2026-10-21T08:${String(i % 60).padStart(2, '0')}:00+02:00`, finished: `2026-10-21T08:${String(i % 60).padStart(2, '0')}:30+02:00`,
  kind: i % 2 === 0 ? 'test' : 'command', status: 'succeeded', subject: `npm test -- step ${i}`, output: 'é'.repeat(outputChars), truncated: true,
}))

test('a record over the 4 MiB Claude Code reads at once still loads, and its next save drops the old step log', async ($, on) => {
  const task = makeTask({ title: 'Long task', state: 'current', branch: 'task/long' })
  const file = record({ tasks: [{ ...task, activity: oldLog(300, 8_000) } as never] })
  expect(new TextEncoder().encode(file).length).toBeGreaterThan(4_194_304)
  on('tool.call', () => ({ result: { stdout: 'On branch task/long', exitCode: 0 } }) as never)
  const { mem } = await startSession($, on, { file })
  const ui = await mountView($, 'terminal', 'current')

  expect(await ui.find({ type: 'Text', text: "Couldn't read your task record" })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Long task/ })).toBeDefined()
  await ui.unmount()

  await $.tool.call({ tool: 'Bash', command: 'git status' } as never)
  const saved = mem.files.get(FILE)!
  expect(new TextEncoder().encode(saved).length).toBeLessThan(100_000)
  expect(saved).not.toContain('"activity"')
  expect(saved).not.toContain('éééé')
  expect(recordOf(mem).tasks[0]?.step).toMatchObject({ kind: 'command', subject: 'git status', status: 'succeeded' })
})

test('the task in progress shows one line with the step it is on now', async ($, on) => {
  let seen: string | undefined
  on('tool.call', async () => {
    const ui = await mountView($, 'terminal', 'current')
    seen = (await ui.find({ type: 'Text', text: /^ {2}Now: / }))?.text
    await ui.unmount()

    return { result: { stdout: '3 pass', exitCode: 0 } } as never
  })
  const { mem } = await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Now', state: 'current' })] }) })

  await $.tool.call({ tool: 'Bash', command: 'npm test\necho done' } as never)
  expect(seen).toBe('  Now: running checks · npm test')
  const ui = await mountView($, 'terminal', 'current')
  expect((await ui.find({ type: 'Text', text: /^ {2}Last step: / }))?.text).toBe('  Last step: ran checks · npm test')
  expect(await ui.find({ type: 'Text', text: /3 pass/ })).toBeUndefined()
  await ui.unmount()
  expect(mem.files.get(FILE)).not.toContain('3 pass')
})

test('a record the engine will not open says why and what to do, not only that it could not be read', async ($, on) => {
  await startSession($, on, { file: record(), refused: [FILE] })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: "Couldn't read your task record" })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Claude Code could not open the file.' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Check that .+ is there and that you can read it, then try again\. The debug log has the details\.$/ })).toBeDefined()
  expect(await ui.find({ key: 'retry' })).toBeDefined()
  await ui.unmount()
})

test('after a /clear the record is read again', async ($, on) => {
  on('classic.SessionStart', () => ({}))
  const { mem } = await startSession($, on, { file: record() })
  const task = makeTask({ title: 'Filed in another session', priority: 'high' })
  mem.files.set(FILE, record({ tasks: [task] }))

  await $.classic.SessionStart({ source: 'clear' })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'backlog')

    expect(await ui.find({ type: 'Text', text: /Reading your queue…/ })).toBeUndefined()
    expect((await ui.find({ key: `row:${task.id}` }))?.text).toMatch(/^★ \[high\] Filed in another session/)
    await ui.unmount()
  }
})

test('Up next is in priority order with the suggestion marked', async ($, on) => {
  const tasks = [
    makeTask({ title: 'Later', priority: 'low' }),
    makeTask({ title: 'Soon', priority: 'urgent' }),
    makeTask({ title: 'Now', state: 'current' }),
  ]
  await startSession($, on, { file: record({ tasks }) })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'backlog')
    const first = await ui.find({ key: `row:${tasks[1]!.id}` })
    const second = await ui.find({ key: `row:${tasks[0]!.id}` })

    expect(first?.text).toMatch(/^★ \[urgent\] Soon/)
    expect(second?.text).toMatch(/^ {2}\[low\] Later/)
    await ui.unmount()
  }
})

test('/steep for work already waiting names it on the band, and Add to it adds the message there', async ($, on) => {
  const waiting = makeTask({ title: 'Dark mode', state: 'queued' })
  const current = makeTask({ title: 'Retry button', state: 'current', branch: 'task/retry-button' })
  const { mem } = await startSession($, on, { file: record({ tasks: [current, waiting] }) })
  await $.command.run({ command: 'steep', args: 'dark mode', ...COMMAND })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: 'Already waiting: "Dark mode". Add this message to it, or Save it as a task of its own.' })).toBeDefined()
  await band.press({ key: 'add-to-alike' })
  await band.unmount()

  const saved = recordOf(mem).tasks
  expect(saved).toHaveLength(2)
  expect(saved.find(t => t.id === waiting.id)?.messages).toEqual(['dark mode'])
})

test('work that looks done already is named on the band with no Add to it', async ($, on) => {
  const done = makeTask({ title: 'Export CSV', state: 'done', finished: '2026-11-02T10:00:00+02:00' })
  const current = makeTask({ title: 'Retry button', state: 'current', branch: 'task/retry-button' })
  await startSession($, on, { file: record({ tasks: [current, done] }) })
  await $.command.run({ command: 'steep', args: 'export csv', ...COMMAND })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: 'Looks done already: "Export CSV", finished 2026-11-02. Save only if this is more work.' })).toBeDefined()
  expect(await band.find({ key: 'add-to-alike' })).toBeUndefined()
  await band.unmount()
})

test('a held start shows what is left and Check again', async ($, on) => {
  const { mem } = await startSession($, on, { file: record(), status: DIRTY })
  await $.command.run({ command: 'steep', args: 'add dark mode', ...COMMAND })
  for (const surface of SURFACES) {
    const band = await $.ui.mount({ ...BAND, surface })
    await band.press({ key: 'save' })
    await band.unmount()
    const ui = await mountView($, surface, 'current')

    expect(await ui.find({ type: 'Text', text: '3 files not committed · 2 commits not pushed' })).toBeDefined()
    expect(await ui.find({ key: 'check-again' })).toBeDefined()
    await ui.unmount()
    break
  }
  expect(mem.runs.some(argv => argv.includes('switch'))).toBe(false)
})

test('Is this done for now? Yes leads to the difficulty band', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  await startSession($, on, { file: record({ tasks: [task] }) })
  await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'current')
    expect(await ui.find({ type: 'Text', text: /Is this done for now\?/ })).toBeDefined()
    await ui.press({ key: 'done-yes' })
    await ui.unmount()

    const band = await $.ui.mount({ ...BAND, surface })
    expect(await band.find({ key: 'diff:hard' })).toBeDefined()
    expect(await band.find({ key: 'save-difficulty' })).toBeDefined()
    await band.unmount()
    break
  }
})

test('the file band: pick high and hard, Save, toast Queued: … (high)', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen, mem } = await startSession($, on, {
    file: record({ tasks: [task] }),
    reply: '{"kind":"new","intent":"improving","title":"Dark mode","difficulty":"light"}',
  })
  await $.prompt.submit({ text: 'add dark mode', wait: false, origin: { kind: 'composer' } })

  for (const surface of SURFACES) {
    const band = await $.ui.mount({ ...BAND, surface })
    expect(await band.find({ type: 'Text', text: /New task: Dark mode/ })).toBeDefined()
    await band.press({ key: 'prio:high' })
    await band.press({ key: 'diff:hard' })
    await band.press({ key: 'save' })
    await band.unmount()
    break
  }

  expect(seen.toasts).toEqual(['Queued: Dark mode (high)'])
  const saved = (JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks.find(t => t.title === 'Dark mode')
  expect([saved?.priority, saved?.difficulty.expected, saved?.state]).toEqual(['high', 'hard', 'queued'])
})

test("the unsure band without a check says the check didn't run", async ($, on) => {
  await startSession($, on, { file: record() })
  await $.prompt.submit({ text: 'hmm', wait: false, origin: { kind: 'composer' } })

  for (const surface of SURFACES) {
    const band = await $.ui.mount({ ...BAND, surface })
    expect(await band.find({ type: 'Text', text: "The check didn't run, so pick one." })).toBeDefined()
    expect(await band.find({ key: 'same-task' })).toBeDefined()
    expect(await band.find({ key: 'new-task' })).toBeDefined()
    expect(await band.find({ key: 'quick-question' })).toBeDefined()
    await band.unmount()
  }
})

test('/steep files without a check', async ($, on) => {
  await startSession($, on, { file: record() })
  const answer = await $.command.run({ command: 'steep', args: 'add dark mode', ...COMMAND })

  expect(JSON.stringify(answer)).toContain('band above the prompt')
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: /New task: add dark mode/ })).toBeDefined()
  await band.unmount()
})

test('a subagent finishing writes no handoff note and clears nothing', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen, clock } = await startSession($, on, { file: record({ tasks: [task] }), tokens: 200_000, reply: 'note' })
  const turn = { answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'end_turn', category: null, explanation: null }

  await $.turn.complete({ ...turn, agentId: 'a1' } as never)
  await clock.settle()
  expect(seen.forks).toBe(0)
  expect(seen.clears).toBe(0)

  await $.turn.complete(turn as never)
  await clock.settle()
  expect(seen.forks).toBe(1)
  expect(seen.clears).toBe(1)
})

test('a git error at the start still registers the tools and the commands', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now' })
  const { seen } = await startSession($, on, { file: record({ tasks: [task] }), status: 'missing' })

  expect(seen.tools).toEqual(['task_looks_done', 'propose_commit', 'set_test_profile'])
  expect(seen.commands).toEqual(['queue-tea', 'done', 'steep', 'brew', 'instant', 'tea', 'feature'])
})

const DAY_ONE = '2026-10-21'
const HANDOFF = [
  'Overview:',
  '- Redesign the panel',
  'What changed:',
  '- Wrote the bars',
  'Current state:',
  '- On task/now, 2 files not committed, 130 tests pass',
  'Decisions:',
  '- Stacked sections',
  'Next steps:',
  '- Write the spec',
].join('\n')

test('the views: a bar each with its count, the done list and the week chart', async ($, on) => {
  const tasks = [
    makeTask({ title: 'Now', state: 'current', priority: 'high', branch: 'task/now', minutesByDay: { '2026-10-20': 30 } }),
    makeTask({ title: 'Waiting', priority: 'urgent' }),
    makeTask({ title: 'Finished', state: 'done', finished: '2026-10-21T08:00:00+02:00', minutesByDay: { [DAY_ONE]: 60 } }),
  ]
  await startSession($, on, { file: record({ tasks }) })
  for (const surface of SURFACES) {
    let ui = await mountView($, surface, 'current')
    expect(await ui.find({ type: 'Text', text: /▶ In progress \(1\)/ })).toBeDefined()
    expect(await ui.find({ key: 'done' })).toBeDefined()
    expect(await ui.find({ key: 'back' })).toBeDefined()
    await ui.unmount()

    ui = await mountView($, surface, 'backlog')
    expect(await ui.find({ type: 'Text', text: /○ Backlog \(1\)/ })).toBeDefined()
    await ui.unmount()

    ui = await mountView($, surface, 'history')
    expect(await ui.find({ type: 'Text', text: /✓ Done this week \(1\) · 1h 30m/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Finished · done 1h/ })).toBeDefined()
    expect((await ui.find({ type: 'Text', text: /^M / }))?.text).toBe('M    T ▄  W █  T    F    S    S  ')
    await ui.unmount()
  }
})

test('the backlog has a New task field that files what is typed', async ($, on) => {
  const tasks = [makeTask({ title: 'Waiting', priority: 'urgent' })]
  await startSession($, on, { file: record({ tasks }) })
  const ui = await mountView($, 'terminal', 'backlog')

  await ui.input({ key: 'new-task', text: 'Write the docs' })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: /New task: Write the docs/ })).toBeDefined()
  await band.unmount()
  await ui.unmount()
})

test('Continue shows the handoff note as numbered sections', async ($, on) => {
  const task = makeTask({
    title: 'Now',
    state: 'current',
    handoff: { text: HANDOFF, written: '2026-10-21T08:30:00+02:00' },
  })
  await startSession($, on, { file: record({ tasks: [task] }) })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'current')

    expect(await ui.find({ type: 'Text', text: /Handoff note · 08:30/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '1 Overview' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '5 Next steps' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '☐ Write the spec' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '✓ Wrote the bars' })).toBeDefined()
    expect(await ui.find({ key: 'continue' })).toBeDefined()
    await ui.unmount()
  }
})

test('Continue shows the checkpoint Claude wrote, as numbered sections', async ($, on) => {
  const task = makeTask({
    title: 'Now',
    state: 'current',
    checkpoint: {
      ...emptyCheckpoint(),
      written: '2026-10-21T08:45:00+02:00',
      goal: 'Show the checkpoint on the card',
      changes: ['Read the card in menu.tsx'],
      remaining: ['Write the test'],
      nextAction: 'Run the tests',
    },
  })
  await startSession($, on, { file: record({ tasks: [task] }) })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'current')

    expect(await ui.find({ type: 'Text', text: /Checkpoint · 08:45/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '1 Goal' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Show the checkpoint on the card' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '✓ Read the card in menu.tsx' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '☐ Write the test' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '4 Next action' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '☐ Run the tests' })).toBeDefined()
    expect(await ui.find({ key: 'continue' })).toBeDefined()
    await ui.unmount()
  }
})

test('task_looks_done with what Claude checked shows it beside the question', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  await startSession($, on, { file: record({ tasks: [task] }) })
  await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done', checked: 'ran the tests: 130 pass' } as never)
  const ui = await mountView($, 'terminal', 'current')

  expect(await ui.find({ type: 'Text', text: 'Claude checked: ran the tests: 130 pass' })).toBeDefined()
  await ui.press({ key: 'done-not-yet' })
  expect(await ui.find({ type: 'Text', text: /Claude checked/ })).toBeUndefined()
  await ui.unmount()
})

test('Back to queue saves a handoff note and puts the task in Up next on its branch', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now', startCommit: '1a2b3c4' })
  const { mem, seen, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    reply: HANDOFF,
    git: { 'git log -1 --format=%h %s': { stdout: '1a2b3c4 Add bars\n' } },
  })
  const ui = await mountView($, 'terminal', 'current')
  await ui.press({ key: 'back' })
  await clock.settle()

  const saved = (JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks[0]!
  expect([saved.state, saved.branch, saved.startCommit, saved.handoff?.text]).toEqual(['queued', 'task/now', '1a2b3c4', HANDOFF])
  expect(seen.forks).toBe(1)
  expect(seen.toasts).toEqual(['Back in the backlog: Now'])
  await ui.press({ key: 'menu:back' })
  await ui.press({ key: 'menu:backlog' })
  expect((await ui.find({ key: `row:${task.id}` }))?.text).toMatch(/^★ \[mid\] Now/)
  expect(await ui.find({ type: 'Text', text: /task\/now/ })).toBeDefined()
  await ui.unmount()
})

test('a commit made during a turn is named in the menu', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now' })
  const { mem, seen, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    git: {
      'git rev-parse HEAD': { stdout: 'aaaaaaa\n' },
      'git symbolic-ref --short -q HEAD': { stdout: 'task/now\n' },
      'git log --format=%h %s aaaaaaa..bbbbbbb': { stdout: 'bbbbbbb Sneaky commit\n' },
    },
  })
  const turn = { answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'end_turn', category: null, explanation: null }

  await $.turn.start({ text: 'go', turnId: 't1' })
  mem.git['git rev-parse HEAD'] = { stdout: 'bbbbbbb\n' }
  await $.turn.complete(turn as never)
  await clock.settle()

  expect(seen.toasts).toEqual(['Queue-tea: a commit appeared: bbbbbbb Sneaky commit'])
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /During the last turn a commit appeared: bbbbbbb Sneaky commit/ })).toBeDefined()
  await ui.press({ key: 'dismiss-warning' })
  expect(await ui.find({ type: 'Text', text: /During the last turn/ })).toBeUndefined()
  await ui.unmount()
})

const TURN = { answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'end_turn', category: null, explanation: null }
const NEW_REPLY = '{"kind":"new","intent":"improving","title":"Dev server","difficulty":"light"}'
// A git command that makes or changes the branch; listing them is neither.
const isBranchRun = (argv: string[]) => argv[0] === 'git' && ['switch', 'checkout'].includes(argv[1] ?? '')
const noteOf = (answer: { context?: readonly string[] }) => (answer.context ?? []).join('\n')

// The turn the engine runs for a submitted prompt: its start, then its end.
const runTurn = async ($: Engine, clock: { settle: () => Promise<void> }, text: string, turnId = 't1') => {
  await $.turn.start({ text, turnId })
  await $.turn.complete({ ...TURN, turnId } as never)
  await clock.settle()
}

test('/brew sends the request as Rohan’s, outside the queue: no check, no task, no branch, no clear', async ($, on) => {
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login' })
  const { seen, mem, clock } = await startSession($, on, { file: record({ tasks: [task] }), reply: NEW_REPLY })
  const runs = mem.runs.length

  const answer = await $.command.run({ command: 'brew', args: ' start the dev server and tell me its URL ', ...COMMAND })
  await clock.settle()

  expect(answer.text).toBe('Brewing now, outside the queue.')
  expect(noteOf(answer)).toContain('Rohan ran /brew')
  expect(noteOf(answer)).toContain('"Fix login"')
  expect(seen.logs).toEqual([])
  expect(seen.prompts).toEqual([
    { text: 'start the dev server and tell me its URL', origin: { kind: 'plugin', name: 'queue-tea', asUser: true } },
  ])

  await runTurn($, clock, 'start the dev server and tell me its URL')
  expect(seen.forks).toBe(0)
  expect(seen.clears).toBe(0)
  expect(mem.runs.slice(runs).filter(isBranchRun)).toEqual([])
  expect((JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks.map(t => [t.title, t.state, t.branch])).toEqual([
    ['Fix login', 'current', 'task/fix-login'],
  ])
})

test('/brew with nothing after it says what to write and sends nothing', async ($, on) => {
  const { seen, clock } = await startSession($, on, { file: record() })

  const answer = await $.command.run({ command: 'brew', args: '  ', ...COMMAND })
  await clock.settle()

  expect(answer.text).toBe('Write what you want after the command: /brew <request>')
  expect(answer.context).toBeUndefined()
  expect(seen.prompts).toEqual([])
})

test('/instant is /brew, and /tea asks for an answer that changes no files', async ($, on) => {
  const { seen, clock } = await startSession($, on, { file: record() })

  const instant = await $.command.run({ command: 'instant', args: 'run the tests', ...COMMAND })
  await clock.settle()
  await runTurn($, clock, 'run the tests')
  const tea = await $.command.run({ command: 'tea', args: 'how do I start the server?', ...COMMAND })
  await clock.settle()

  expect(tea.text).toBe('Pouring an answer, outside the queue.')
  expect(seen.prompts.map(p => p.text)).toEqual(['run the tests', 'how do I start the server?'])
  expect(noteOf(instant)).toContain('Rohan ran /brew')
  expect(noteOf(tea)).toContain('Rohan ran /tea')
  expect(noteOf(tea)).toContain('change no files')
  expect(seen.forks).toBe(0)
})

test('during a /brew turn task_looks_done asks nothing; after it, it asks again', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  const asksDone = async () => {
    const ui = await mountView($, 'terminal', 'current')
    const found = await ui.find({ type: 'Text', text: /Is this done for now\?/ })
    await ui.unmount()

    return found !== undefined
  }

  await $.command.run({ command: 'brew', args: 'start the server', ...COMMAND })
  await clock.settle()
  await $.turn.start({ text: 'start the server', turnId: 't1' })
  const during = await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' })
  expect(JSON.stringify(during)).toContain('errand')
  expect(await asksDone()).toBe(false)

  await $.turn.complete(TURN as never)
  await clock.settle()
  await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' })
  expect(await asksDone()).toBe(true)
})

test('a /brew turn past the size starts no fresh conversation; the next turn does', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen, clock } = await startSession($, on, { file: record({ tasks: [task] }), tokens: 200_000, reply: 'note' })

  await $.command.run({ command: 'brew', args: 'start the server', ...COMMAND })
  await clock.settle()
  await runTurn($, clock, 'start the server')
  expect(seen.forks).toBe(0)
  expect(seen.clears).toBe(0)

  await runTurn($, clock, 'and the tests?', 't2')
  expect(seen.forks).toBe(1)
  expect(seen.clears).toBe(1)
})

test('a message typed after /brew is checked as before', async ($, on) => {
  const { seen, clock } = await startSession($, on, { file: record(), reply: NEW_REPLY })

  await $.command.run({ command: 'brew', args: 'start the server', ...COMMAND })
  await clock.settle()
  await runTurn($, clock, 'start the server')
  await $.prompt.submit({ text: 'start the server', wait: false, origin: { kind: 'composer' } })

  expect(seen.forks).toBe(1)
  expect(seen.prompts.map(p => p.text)).toEqual(['start the server'])
})

// Claude Code takes no prompt from a plugin that starts with /: it would run
// as a command. Such a request used to be dropped after "Brewing now".
test('/brew with words that start with / sends nothing, says why and puts the line back in the empty prompt box', async ($, on) => {
  const fills = promptBox(on, '')
  const { seen, clock } = await startSession($, on, { file: record() })

  const answer = await $.command.run({ command: 'brew', args: ' /plan the workspace switcher ', ...COMMAND })
  await clock.settle()

  expect(answer.text).toBe('Not sent: words that start with / run as a command. Put a word before the / and send it again.')
  expect(answer.context).toBeUndefined()
  expect(seen.prompts).toEqual([])
  expect(fills).toEqual([{ text: '/brew /plan the workspace switcher', mode: 'append' }])
})

test('a /brew request that does not enter is not lost: Rohan is told and it goes back in the empty prompt box', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const fills = promptBox(on, '')
  const { seen, clock } = await startSession($, on, { file: record({ tasks: [task] }), drop: 'a Stop stands' })

  const answer = await $.command.run({ command: 'brew', args: 'start the dev server', ...COMMAND })
  await clock.settle()

  expect(answer.text).toBe('Brewing now, outside the queue.')
  expect(seen.logs).toEqual(['/brew failed: a Stop stands'])
  expect(seen.toasts).toEqual(['Queue-tea: /brew did not reach Claude. It is back in the prompt to send again.'])
  expect(fills).toEqual([{ text: '/brew start the dev server', mode: 'append' }])

  // No errand is on its way: the same words typed next are the task's.
  await $.turn.start({ text: 'start the dev server', turnId: 't1' })
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' }))).not.toContain('errand')
})

test('a /brew request that does not enter leaves a draft typed since alone, and says to send it again', async ($, on) => {
  const fills = promptBox(on, 'something else')
  const { seen, clock } = await startSession($, on, { file: record(), drop: 'a Stop stands' })

  await $.command.run({ command: 'brew', args: 'start the dev server', ...COMMAND })
  await clock.settle()

  expect(seen.toasts).toEqual(['Queue-tea: /brew did not reach Claude. Send it again.'])
  expect(fills).toEqual([])
})

// The held message's band: Cancel, and where a message sent on counts.

// The prompt box beneath the plugin: what it holds, and what is put in it.
const promptBox = (on: On, draft: string) => {
  const fills: { text: string; mode: string }[] = []
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }))
  on('prompt.fill', (_, e) => {
    fills.push({ text: e.text, mode: e.mode })

    return { isFilled: true }
  })

  return fills
}

test('Cancel on a held new task sends nothing, files nothing, and puts the message back in the empty prompt box', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const fills = promptBox(on, '')
  const { seen, mem } = await startSession($, on, { file: record({ tasks: [task] }), reply: NEW_REPLY })
  await $.prompt.submit({ text: 'start the dev server', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'cancel' })
  expect(await band.find({ type: 'Text', text: /New task: Dev server/ })).toBeUndefined()
  await band.unmount()

  expect(seen.prompts).toEqual([])
  expect(fills).toEqual([{ text: 'start the dev server', mode: 'append' }])
  expect((JSON.parse(mem.files.get(FILE)!) as ProjectRecord).tasks.map(t => t.title)).toEqual(['Now'])
})

test('Cancel on the unsure band leaves a draft typed since alone, and the next band goes up', async ($, on) => {
  const fills = promptBox(on, 'half typed')
  const { seen } = await startSession($, on, { file: record() })
  await $.prompt.submit({ text: 'hmm', wait: false, origin: { kind: 'composer' } })
  await $.prompt.submit({ text: 'and this', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: 'hmm' })).toBeDefined()
  await band.press({ key: 'cancel' })
  expect(await band.find({ type: 'Text', text: 'and this' })).toBeDefined()
  await band.unmount()

  expect(seen.prompts).toEqual([])
  expect(fills).toEqual([])
})

test('Quick question sends the message as Rohan’s; its time goes to the project and it is not counted', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen, mem, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    reply: '{"kind":"unsure","intent":"understanding"}',
  })
  await $.prompt.submit({ text: 'what does this error mean?', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'quick-question' })
  await band.unmount()
  await clock.advance(5 * 60_000)
  await runTurn($, clock, 'what does this error mean?')

  expect(seen.prompts).toEqual([
    { text: 'what does this error mean?', origin: { kind: 'plugin', name: 'queue-tea', asUser: true } },
  ])
  const saved = JSON.parse(mem.files.get(FILE)!) as ProjectRecord
  expect(saved.unassignedMinutesByDay).toEqual({ [DAY_ONE]: 5 })
  expect(saved.tasks[0]!.minutesByDay).toEqual({})
  expect(saved.tasks[0]!.effort.understandingMessages).toBe(0)
})

test('Same task on the unsure band counts the message once, and its time goes to the task', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { mem, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    reply: '{"kind":"unsure","intent":"understanding"}',
  })
  await $.prompt.submit({ text: 'why does it fail?', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'same-task' })
  await band.unmount()
  await clock.advance(5 * 60_000)
  await runTurn($, clock, 'why does it fail?')

  const saved = JSON.parse(mem.files.get(FILE)!) as ProjectRecord
  expect(saved.tasks[0]!.minutesByDay).toEqual({ [DAY_ONE]: 5 })
  expect(saved.tasks[0]!.effort.understandingMessages).toBe(1)
})

// The tea cup above the prompt and the menu it opens.

const ENTRIES = ['brew', 'backlog', 'current', 'history', 'usage', 'settings', 'help'] as const
const SAME_REPLY = '{"kind":"same","intent":"improving"}'
const FOCUSED = { ...PANE, props: { ...PANE.props, isFocused: true } }
const recordOf = (mem: ReturnType<typeof memoryHost>) => JSON.parse(mem.files.get(FILE)!) as ProjectRecord

test('/queue-tea opens the menu asking for the keys, so Esc closes it; opening it files nothing', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now' })
  const { mem, seen } = await startSession($, on, { file: record({ tasks: [task] }) })
  const before = mem.files.get(FILE)
  expect(seen.opens).toEqual([])

  const answer = await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  expect(answer.text).toBe('Queue-tea menu opened.')
  expect(seen.opens[0]).toMatchObject({ id: 'queue-tea', focus: true, closeOnEscape: true })

  const ui = await $.ui.mount({ ...FOCUSED, surface: 'terminal' })
  for (const [i, view] of ENTRIES.entries()) {
    expect((await ui.find({ key: `menu:${view}` }))?.props.hotkey).toBe(String(i + 1))
  }
  expect((await ui.find({ key: 'menu:brew' }))?.props.autoFocus).toBe(true)
  expect(await ui.find({ type: 'Text', text: '1–7 pick · tab move · enter press · esc close' })).toBeDefined()
  await ui.unmount()

  expect(mem.files.get(FILE)).toBe(before)
  expect(recordOf(mem).tasks.length).toBe(1)
  expect(seen.prompts).toEqual([])
})

test('keyboard: every view has m back to the list, and a closed menu opens on the list again', async ($, on) => {
  const { seen } = await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Waiting' })] }) })
  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  const ui = await $.ui.mount({ ...FOCUSED, surface: 'terminal' })

  for (const view of ENTRIES) {
    await ui.press({ key: `menu:${view}` })
    expect((await ui.find({ key: 'menu:back' }))?.props.hotkey).toBe('m')
    expect(await ui.find({ key: 'menu:brew' })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: 'm menu · tab move · enter press · esc close' })).toBeDefined()
    await ui.press({ key: 'menu:back' })
    expect(await ui.find({ key: 'menu:brew' })).toBeDefined()
  }

  await ui.press({ key: 'menu:history' })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await band.find({ key: 'cup-menu' }))?.text).toBe('Close menu')
  await band.press({ key: 'cup-menu' })
  expect(seen.closes).toEqual(['queue-tea'])
  expect((await band.find({ key: 'cup-menu' }))?.text).toBe('Menu')
  await band.unmount()

  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  expect(await ui.find({ key: 'menu:brew' })).toBeDefined()
  await ui.unmount()
})

test('docked 46 columns wide, the list and the hint without the keys fit uncut', async ($, on) => {
  await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Waiting' })] }) })
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 46 }, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: 'click or ctrl+x tab for keys · esc closes' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '/config options and paths' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '/steep /brew /tea /feature' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /…$/ })).toBeUndefined()
  await ui.unmount()
})

test('Help, under the list: each command it names is registered, the keys by where they work, and it writes nothing', async ($, on) => {
  const { mem, seen } = await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Waiting' })] }) })
  const before = mem.files.get(FILE)

  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'help')

    for (const { usage, does } of HELP_COMMANDS) {
      expect(seen.commands).toContain(usage.split(' ')[0]!.slice(1))
      expect(await ui.find({ type: 'Text', text: usage })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: does })).toBeDefined()
    }
    expect(await ui.find({ type: 'Text', text: /d done · b back to queue/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /p part of… · a active feature/ })).toBeDefined()
    expect(await ui.find({ key: 'menu:back' })).toBeDefined()
    await ui.unmount()
  }
  expect(mem.files.get(FILE)).toBe(before)
})

test('/done opens the menu on Current task, where the question is', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen } = await startSession($, on, { file: record({ tasks: [task] }) })

  const answer = await $.command.run({ command: 'done', args: '', ...COMMAND })
  expect(answer.text).toBe('Asked in the Queue-tea menu.')
  expect(seen.opens[0]).toMatchObject({ id: 'queue-tea', focus: true, closeOnEscape: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: 'Is this done for now?' })).toBeDefined()
  expect(await ui.find({ key: 'done-yes' })).toBeDefined()
  await ui.unmount()
})

test('Backlog: priority, Remove and Start go through the queue engine', async ($, on) => {
  const tidy = makeTask({ title: 'Tidy', priority: 'low' })
  const typo = makeTask({ title: 'Typo', priority: 'okay' })
  const { mem } = await startSession($, on, { file: record({ tasks: [tidy, typo] }), status: DIRTY })
  const ui = await mountView($, 'terminal', 'backlog')

  await ui.press({ key: `row:${tidy.id}` })
  await ui.press({ key: `prio:${tidy.id}:high` })
  expect(recordOf(mem).tasks.find(t => t.id === tidy.id)?.priority).toBe('high')

  await ui.press({ key: `row:${typo.id}` })
  await ui.press({ key: `remove:${typo.id}` })
  expect(recordOf(mem).tasks.find(t => t.id === typo.id)?.state).toBe('removed')

  // Start: the git check holds it, and the menu moves to where Check again is.
  await ui.press({ key: `row:${tidy.id}` })
  await ui.press({ key: `start:${tidy.id}` })
  expect(await ui.find({ type: 'Text', text: '3 files not committed · 2 commits not pushed' })).toBeDefined()
  expect(await ui.find({ key: 'check-again' })).toBeDefined()
  expect(mem.runs.some(isBranchRun)).toBe(false)
  await ui.unmount()
})

test('Backlog: Play next puts a task first and says why, Start ★ names it; pressed again, it comes off', async ($, on) => {
  const tidy = makeTask({ title: 'Tidy', priority: 'low' })
  const login = makeTask({ title: 'Login', priority: 'high' })
  const { mem } = await startSession($, on, { file: record({ tasks: [tidy, login] }) })
  const ui = await mountView($, 'terminal', 'backlog')
  expect((await ui.find({ key: `row:${login.id}` }))?.text).toMatch(/^★ \[high\] Login/)

  await ui.press({ key: `row:${tidy.id}` })
  await ui.press({ key: `play-next:${tidy.id}` })
  expect(recordOf(mem).playNext).toBe(tidy.id)
  expect((await ui.find({ key: `row:${tidy.id}` }))?.text).toMatch(/^★ \[low\] Tidy/)
  expect(await ui.find({ type: 'Text', text: /you chose Play next/ })).toBeDefined()

  await ui.press({ key: 'menu:back' })
  await ui.press({ key: 'menu:current' })
  expect((await ui.find({ key: 'start-next' }))?.text).toBe('Start ★ Tidy')
  await ui.press({ key: 'menu:back' })
  await ui.press({ key: 'menu:backlog' })

  await ui.press({ key: `row:${tidy.id}` })
  expect((await ui.find({ key: `play-next:${tidy.id}` }))?.text).toBe('Play next •')
  await ui.press({ key: `play-next:${tidy.id}` })
  expect(recordOf(mem).playNext).toBeNull()
  expect((await ui.find({ key: `row:${login.id}` }))?.text).toMatch(/^★ \[high\] Login/)
  await ui.unmount()
})

test('Backlog: each task shows its estimate, and Time I have puts what fits first', async ($, on) => {
  const rewrite = makeTask({ title: 'Rewrite', priority: 'high', difficulty: { expected: 'hard', actual: null } })
  const typo = makeTask({ title: 'Typo', priority: 'low', difficulty: { expected: 'light', actual: null } })
  await startSession($, on, { file: record({ tasks: [rewrite, typo] }) })
  const ui = await mountView($, 'terminal', 'backlog')
  expect(await ui.find({ type: 'Text', text: /Hard · ~4h · / })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Light · ~30m short · / })).toBeDefined()
  expect((await ui.find({ key: 'time' }))?.text).toBe('Time I have: any')
  expect((await ui.find({ key: `row:${rewrite.id}` }))?.text).toMatch(/^★ \[high\] Rewrite/)

  await ui.press({ key: 'time' })
  expect((await ui.find({ key: 'time' }))?.text).toBe('Time I have: 30m')
  expect((await ui.find({ key: `row:${typo.id}` }))?.text).toMatch(/^★ \[low\] Typo/)
  expect(await ui.find({ type: 'Text', text: /low · fits 30m/ })).toBeDefined()

  for (const label of ['1h', '2h', 'any']) {
    await ui.press({ key: 'time' })
    expect((await ui.find({ key: 'time' }))?.text).toBe(`Time I have: ${label}`)
  }
  expect((await ui.find({ key: `row:${rewrite.id}` }))?.text).toMatch(/^★ \[high\] Rewrite/)
  await ui.unmount()
})

test('Backlog: Blocked… sets what a task waits for; it moves to Blocked, and Unblock brings it back', async ($, on) => {
  const api = makeTask({ title: 'API', priority: 'mid' })
  const screen = makeTask({ title: 'Screen', priority: 'high' })
  const { mem } = await startSession($, on, { file: record({ tasks: [api, screen] }) })
  const ui = await mountView($, 'terminal', 'backlog')

  await ui.press({ key: `row:${screen.id}` })
  await ui.press({ key: `block:${screen.id}` })
  expect(await ui.find({ type: 'Text', text: /What does Screen wait for\?/ })).toBeDefined()
  await ui.press({ key: 'block-cancel' })
  expect(await ui.find({ type: 'Text', text: /What does Screen wait for\?/ })).toBeUndefined()

  // Cancel goes back to the row, still open.
  await ui.press({ key: `block:${screen.id}` })
  await ui.press({ key: `wait:${api.id}` })
  expect(recordOf(mem).tasks.find(t => t.id === screen.id)?.blockedBy).toEqual([api.id])
  expect(await ui.find({ type: 'Text', text: /Blocked \(1\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /waits for API/ })).toBeDefined()
  // API takes the priority of what waits for it, and is the suggestion.
  expect((await ui.find({ key: `row:${api.id}` }))?.text).toMatch(/^★ \[mid\] API/)
  expect(await ui.find({ type: 'Text', text: /high, from what waits for it · unblocks Screen/ })).toBeDefined()

  await ui.press({ key: `row:${screen.id}` })
  await ui.press({ key: `unblock:${screen.id}` })
  expect(recordOf(mem).tasks.find(t => t.id === screen.id)?.blockedBy).toEqual([])
  expect(await ui.find({ type: 'Text', text: /Blocked \(/ })).toBeUndefined()
  await ui.unmount()
})

test('Backlog: other projects with tasks waiting, one dim line each', async ($, on) => {
  const other = { ...emptyRecord('example-app', '/q'), tasks: [makeTask({ title: 'Fix the login' }), makeTask({ title: 'Docs', priority: 'low' })] }
  const idle = emptyRecord('idle-app', '/r')
  await startSession($, on, {
    file: record({ tasks: [makeTask({ title: 'Here' })] }),
    others: { [recordPath('/h', projectKey('/q'))]: JSON.stringify(other), [recordPath('/h', projectKey('/r'))]: JSON.stringify(idle) },
  })
  const ui = await mountView($, 'terminal', 'backlog')

  expect(await ui.find({ type: 'Text', text: /Other projects \(1\)/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'example-app · 2 waiting · ★ Fix the login' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /idle-app/ })).toBeUndefined()
  await ui.unmount()
})

test('Current task: what has moved under it is named, in the warning colour', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now', baseBranch: 'main', startCommit: '1a2b3c4' })
  await startSession($, on, { file: record({ tasks: [task] }) })
  const ui = await mountView($, 'terminal', 'current')

  expect((await ui.find({ type: 'Text', text: '! The branch task/now is gone.' }))?.props.color).toBe('warning')
  await ui.unmount()
})

test('Usage: the current task’s lines so far, from git since it started, measured again after each turn', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'main', startCommit: '1a2b3c4' })
  const { mem, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    git: { 'git diff --shortstat 1a2b3c4': { stdout: ' 3 files changed, 42 insertions(+), 7 deletions(-)\n' } },
  })
  const ui = await mountView($, 'terminal', 'usage')
  expect(await ui.find({ type: 'Text', text: /changed · \+42 −7 lines$/ })).toBeDefined()

  mem.git['git diff --shortstat 1a2b3c4'] = { stdout: ' 4 files changed, 50 insertions(+), 9 deletions(-)\n' }
  await runTurn($, clock, 'go on')
  expect(await ui.find({ type: 'Text', text: /changed · \+50 −9 lines$/ })).toBeDefined()
  await ui.unmount()
})

test('Usage: a task with no start commit shows no line count rather than +0 −0', async ($, on) => {
  await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Now', state: 'current' })] }) })
  const ui = await mountView($, 'terminal', 'usage')
  expect(await ui.find({ type: 'Text', text: /files read · 0 changed$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /lines/ })).toBeUndefined()
  await ui.unmount()
})

test('Current task: Blocked… with a reason puts it back blocked, with a checkpoint', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', branch: 'task/now', startCommit: '1a2b3c4' })
  const { mem, seen, clock } = await startSession($, on, {
    file: record({ tasks: [task] }),
    reply: HANDOFF,
    git: { 'git log -1 --format=%h %s': { stdout: '1a2b3c4 Add bars\n' } },
  })
  const ui = await mountView($, 'terminal', 'current')
  await ui.press({ key: `block:${task.id}` })
  expect(await ui.find({ type: 'Text', text: /What does Now wait for\?/ })).toBeDefined()
  await ui.input({ key: 'block-reason', text: 'waiting for the API key' })
  await clock.settle()

  const saved = recordOf(mem).tasks[0]!
  expect([saved.state, saved.blockedReason, saved.handoff?.text]).toEqual(['queued', 'waiting for the API key', HANDOFF])
  expect(seen.toasts).toEqual(['Blocked: Now'])
  await ui.unmount()
})

test('moving around the menu leaves the current task, its branch and the record as they were', async ($, on) => {
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', startCommit: '1a2b3c4' })
  const { mem, seen, clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  const before = mem.files.get(FILE)
  const runs = mem.runs.length

  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  for (const view of ENTRIES) {
    await ui.press({ key: `menu:${view}` })
    await ui.press({ key: 'menu:back' })
  }
  await ui.unmount()
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'cup-menu' })
  await band.press({ key: 'cup-menu' })
  await band.unmount()
  await clock.settle()

  expect(mem.files.get(FILE)).toBe(before)
  expect(mem.runs.slice(runs).filter(isBranchRun)).toEqual([])
  expect(seen.clears).toBe(0)
  expect(seen.prompts).toEqual([])
  expect(recordOf(mem).tasks.map(t => [t.title, t.state, t.branch])).toEqual([['Fix login', 'current', 'task/fix-login']])
})

test('tasks in the record are all there after a restart, and the menu shows them', async ($, on) => {
  const now = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login' })
  const next = makeTask({ title: 'Dark mode', priority: 'high' })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [now, next] }) })
  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  await $.command.run({ command: 'steep', args: 'Write the docs', ...COMMAND })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'save' })
  await band.unmount()

  // A restart: a new session reads the same record.
  await $.session.start({ cwd: '/p', surface: 'terminal', isInteractive: true })
  await clock.settle()

  expect(recordOf(mem).tasks.map(t => [t.title, t.state])).toEqual([
    ['Fix login', 'current'],
    ['Dark mode', 'queued'],
    ['Write the docs', 'queued'],
  ])
  const ui = await mountView($, 'terminal', 'backlog')
  expect(await ui.find({ key: `row:${next.id}` })).toBeDefined()
  expect(await ui.find({ text: /Write the docs/ })).toBeDefined()
  await ui.press({ key: 'menu:back' })
  await ui.press({ key: 'menu:current' })
  expect(await ui.find({ type: 'Text', text: /Fix login/ })).toBeDefined()
  await ui.unmount()
})

test('Brew now is the /brew errand: outside the queue, the task and branch kept, the menu closed', async ($, on) => {
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login' })
  const rows = mock.session(on)
  const { mem, seen, clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  const ui = await mountView($, 'terminal', 'brew')

  await ui.input({ key: 'brew', text: ' run the tests ' })
  await clock.settle()

  expect(seen.closes).toEqual(['queue-tea'])
  const note = JSON.stringify(rows.appended().map(row => row.message))
  expect(note).toContain('Rohan ran /brew')
  expect(note).toContain('\\"Fix login\\"')
  expect(seen.prompts).toEqual([{ text: 'run the tests', origin: { kind: 'plugin', name: 'queue-tea', asUser: true } }])

  // Its turn is the errand's: task_looks_done asks nothing during it.
  await $.turn.start({ text: 'run the tests', turnId: 't1' })
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' }))).toContain('errand')
  expect(recordOf(mem).tasks.map(t => [t.title, t.state, t.branch])).toEqual([['Fix login', 'current', 'task/fix-login']])
  await ui.unmount()
})

test('Brew now with words that start with / sends nothing, adds no note and puts the line back in the prompt box', async ($, on) => {
  const rows = mock.session(on)
  const fills = promptBox(on, '')
  const { seen, clock } = await startSession($, on, { file: record() })
  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  const ui = await mountView($, 'terminal', 'brew')

  await ui.input({ key: 'brew', text: '/plan the menu' })
  await clock.settle()

  expect(seen.closes).toEqual(['queue-tea'])
  expect(rows.appended()).toEqual([])
  expect(seen.prompts).toEqual([])
  expect(seen.toasts).toEqual([
    'Queue-tea: Not sent: words that start with / run as a command. Put a word before the / and send it again.',
  ])
  expect(fills).toEqual([{ text: '/brew /plan the menu', mode: 'append' }])
  await ui.unmount()
})

test('the cup idles when nothing is going on', async ($, on) => {
  await startSession($, on, { file: record() })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Client', key: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: '-ω-', in: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'idle' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'Nothing queued' })).toBeDefined()
  await band.unmount()
})

test('the cup brews while a task is current, or while a turn runs outside the queue', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current', minutesByDay: { [DAY_ONE]: 42 } })
  await startSession($, on, { file: record({ tasks: [task] }), reply: SAME_REPLY })
  await $.prompt.submit({ text: 'keep going', wait: false, origin: { kind: 'composer' } })

  let band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: '•ω•', in: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'brewing' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'Now · 42m' })).toBeDefined()
  await band.unmount()

  band = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, isWorking: true } })
  expect(await band.find({ type: 'Text', text: 'brewing' })).toBeDefined()
  await band.unmount()
})

test('the cup needs Rohan when Queue-tea asks, and the menu opens where the answer is', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen } = await startSession($, on, { file: record({ tasks: [task] }) })
  await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: '•o•', in: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: '     !     ', in: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'needs you' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'Is this done for now? Now' })).toBeDefined()

  await band.press({ key: 'cup-menu' })
  expect(seen.opens[0]).toMatchObject({ id: 'queue-tea' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ key: 'done-yes' })).toBeDefined()
  await ui.unmount()
  await band.unmount()
})

test('the cup is pleased just after a task is done', async ($, on) => {
  const done = makeTask({ title: 'Dark mode', state: 'done', finished: '2026-10-21T09:05:00+02:00' })
  await startSession($, on, { file: record({ tasks: [done] }) })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: '^ω^', in: 'cup' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'done' })).toBeDefined()
  expect(await band.find({ type: 'Text', text: 'Finished: Dark mode' })).toBeDefined()
  await band.unmount()
})

test('the steam moves on the surface’s own clock, and nothing is written for it', async ($, on) => {
  const { mem, seen } = await startSession($, on, { file: record() })
  const writes = mem.writes.length
  const band = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, isWorking: true } })
  const steam = async () => (await band.find({ type: 'Text', text: /\(/, in: 'cup' }))?.text

  const first = await steam()
  await band.advance(500)
  const second = await steam()
  await band.advance(500)

  expect(first).toBe('   ) ( )   ')
  expect(second).toBe('   ( ) (   ')
  expect(await steam()).toBe('   ) ) (   ')
  expect(mem.writes.length).toBe(writes)
  expect(seen.opens).toEqual([])
  await band.unmount()
})

test('pointing at the cup winks, and a click opens the menu and closes it', async ($, on) => {
  const { seen } = await startSession($, on, { file: record() })
  const band = await $.ui.mount({
    ...BAND,
    surface: 'terminal',
    viewport: { columns: 120, rows: 40, isFullscreen: true },
  })
  await band.resize({ columns: 11, rows: 3, in: 'cup' })
  expect(await band.find({ type: 'Text', text: ' · /queue-tea, or click the cup' })).toBeDefined()

  await band.pointer({ type: 'enter', x: 5, y: 2 })
  expect(await band.find({ type: 'Text', text: '•ω-', in: 'cup' })).toBeDefined()

  await band.pointer({ type: 'down', x: 5, y: 2, button: 'left' })
  expect(seen.opens[0]).toMatchObject({ id: 'queue-tea', focus: true, closeOnEscape: true })
  expect((await band.find({ key: 'cup-menu' }))?.text).toBe('Close menu')

  await band.pointer({ type: 'down', x: 5, y: 2, button: 'left' })
  expect(seen.closes).toEqual(['queue-tea'])
  expect((await band.find({ key: 'cup-menu' }))?.text).toBe('Menu')
  await band.unmount()
})

test('with no mouse, no Client or little room, the band still works from the keyboard', async ($, on) => {
  const { seen } = await startSession($, on, { file: record() })

  // The main screen reports no clicks: the band names the keyboard way alone.
  const main = await $.ui.mount({ ...BAND, surface: 'terminal', viewport: { columns: 100, rows: 30, isFullscreen: false } })
  expect(await main.find({ type: 'Text', text: ' · /queue-tea' })).toBeDefined()
  expect(await main.find({ type: 'Text', text: /click/ })).toBeUndefined()
  await main.press({ key: 'cup-menu' })
  expect(seen.opens.length).toBe(1)
  await main.unmount()

  // A surface that runs no Client draws the cup still.
  for (const surface of ['vscode', 'mobile'] as const) {
    const still = await $.ui.mount({ ...BAND, surface })
    expect(await still.find({ type: 'Client' })).toBeUndefined()
    expect(await still.find({ type: 'Text', text: '-ω-' })).toBeDefined()
    await still.unmount()
  }

  // A narrow band has the words without the cup.
  const narrow = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 30 } })
  expect(await narrow.find({ type: 'Client' })).toBeUndefined()
  expect(await narrow.find({ type: 'Text', text: 'Nothing queued' })).toBeDefined()
  expect(await narrow.find({ key: 'cup-menu' })).toBeDefined()
  await narrow.unmount()
})

test('Backlog: a feature folds its tasks under it with their progress; tasks on their own stay in the list', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity', priority: 'mid' })
  const keys = makeTask({ title: 'Keys hint', priority: 'high', parentIds: [menu.id] })
  const close = makeTask({ title: 'Close button', parentIds: [menu.id], state: 'done' })
  const docs = makeTask({ title: 'Menu docs', parentIds: [menu.id], blockedReason: 'waiting for copy' })
  const typo = makeTask({ title: 'Typo', priority: 'low' })
  const stuck = makeTask({ title: 'Stuck', blockedReason: 'no key' })
  await startSession($, on, { file: record({ tasks: [menu, keys, close, docs, typo, stuck] }) })
  for (const surface of SURFACES) {
    const ui = await mountView($, surface, 'backlog')

    // Folded: the feature, how far it is, and the ★ task in it named.
    expect((await ui.find({ key: `row:${menu.id}` }))?.text).toMatch(/^\[mid\] Menu parity/)
    expect((await ui.find({ key: `fold:${menu.id}` }))?.text).toBe('▸')
    expect(await ui.find({ type: 'Text', text: /◆ 1\/3 done ▰▰▱▱▱ · 1 blocked/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /★ Keys hint · high/ })).toBeDefined()
    expect(await ui.find({ key: `row:${keys.id}` })).toBeUndefined()
    expect((await ui.find({ key: `row:${typo.id}` }))?.text).toMatch(/^ {2}\[low\] Typo/)
    // The count of what can start is as before; Blocked has the one not under a feature.
    expect(await ui.find({ type: 'Text', text: /○ Backlog \(3\)/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /⊘ Blocked \(1\)/ })).toBeDefined()

    // Unfolded: its tasks in the order they start, then the blocked, then the finished.
    await ui.press({ key: `fold:${menu.id}` })
    expect((await ui.find({ key: `fold:${menu.id}` }))?.text).toBe('▾')
    expect((await ui.find({ key: `row:${keys.id}` }))?.text).toMatch(/^ {2}★ \[high\] Keys hint/)
    expect((await ui.find({ key: `row:${docs.id}` }))?.text).toMatch(/^ {4}\[mid\] Menu docs/)
    expect(await ui.find({ type: 'Text', text: /waiting for copy/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /✓ Close button/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /★ Keys hint · high/ })).toBeUndefined()

    // A task under the feature opens its own buttons; the feature's has no Part of….
    await ui.press({ key: `row:${keys.id}` })
    expect(await ui.find({ key: `start:${keys.id}` })).toBeDefined()
    expect(await ui.find({ key: `part-of:${keys.id}` })).toBeDefined()
    expect(await ui.find({ key: `feature:${keys.id}` })).toBeUndefined()
    await ui.press({ key: `row:${menu.id}` })
    expect(await ui.find({ key: `feature:${menu.id}` })).toBeDefined()
    expect(await ui.find({ key: `part-of:${menu.id}` })).toBeUndefined()
    await ui.press({ key: `row:${menu.id}` })

    await ui.press({ key: `fold:${menu.id}` })
    expect(await ui.find({ key: `row:${keys.id}` })).toBeUndefined()
    await ui.unmount()
  }
})

test('Backlog: a task under two features stands under the first, and the second names it', async ($, on) => {
  const users = makeTask({ title: 'Users', priority: 'high' })
  const admins = makeTask({ title: 'Admins', priority: 'mid' })
  const login = makeTask({ title: 'Sign in', parentIds: [users.id, admins.id] })
  const list = makeTask({ title: 'User list', parentIds: [admins.id] })
  await startSession($, on, { file: record({ tasks: [users, admins, login, list] }) })
  const ui = await mountView($, 'terminal', 'backlog')

  // It counts in both.
  expect(await ui.find({ type: 'Text', text: /◆ 0\/1 done/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /◆ 0\/2 done/ })).toBeDefined()
  await ui.press({ key: `fold:${users.id}` })
  await ui.press({ key: `fold:${admins.id}` })
  expect((await ui.find({ key: `row:${login.id}` }))?.text).toMatch(/Sign in/)
  expect(await ui.find({ type: 'Text', text: /↔ Sign in · listed under Users/ })).toBeDefined()

  // Part of… names both, and a pick there makes it part of that one alone.
  await ui.press({ key: `row:${login.id}` })
  await ui.press({ key: `part-of:${login.id}` })
  expect(await ui.find({ type: 'Text', text: /Now part of Users and Admins\./ })).toBeDefined()
  await ui.unmount()
})

test('Backlog: Part of… puts a task under a feature, and On its own takes it out again', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity' })
  const keys = makeTask({ title: 'Keys hint', parentIds: [menu.id] })
  const docs = makeTask({ title: 'Docs', priority: 'high' })
  const { mem } = await startSession($, on, { file: record({ tasks: [menu, keys, docs] }) })
  const ui = await mountView($, 'terminal', 'backlog')

  await ui.press({ key: `row:${docs.id}` })
  await ui.press({ key: `part-of:${docs.id}` })
  expect(await ui.find({ type: 'Text', text: /Which feature is Docs part of\?/ })).toBeDefined()
  // Not under a task that is itself under a feature.
  expect(await ui.find({ key: `parent:${keys.id}` })).toBeUndefined()
  await ui.press({ key: 'part-of-cancel' })
  expect(await ui.find({ type: 'Text', text: /Which feature/ })).toBeUndefined()

  await ui.press({ key: `part-of:${docs.id}` })
  await ui.press({ key: `parent:${menu.id}` })
  expect(recordOf(mem).tasks.find(t => t.id === docs.id)?.parentIds).toEqual([menu.id])
  expect(await ui.find({ type: 'Text', text: /◆ 0\/2 done/ })).toBeDefined()

  await ui.press({ key: `fold:${menu.id}` })
  await ui.press({ key: `part-of:${docs.id}` })
  expect(await ui.find({ type: 'Text', text: /Now part of Menu parity\./ })).toBeDefined()
  await ui.press({ key: 'parent:none' })
  expect(recordOf(mem).tasks.find(t => t.id === docs.id)?.parentIds).toEqual([])
  expect((await ui.find({ key: `row:${docs.id}` }))?.text).toMatch(/^★ \[high\] Docs/)
  await ui.unmount()
})

test('with a feature active, /steep asks what the task is part of; Save files it under the pick, the current task kept', async ($, on) => {
  const now = makeTask({ title: 'Login', state: 'current', branch: 'task/login' })
  const menu = makeTask({ title: 'Menu parity' })
  const { mem, seen } = await startSession($, on, { file: record({ tasks: [now, menu], feature: menu.id }) })
  const runs = mem.runs.length

  await $.command.run({ command: 'steep', args: 'arrow keys', ...COMMAND })
  for (const surface of SURFACES) {
    const band = await $.ui.mount({ ...BAND, surface })
    expect(await band.find({ type: 'Text', text: 'Is it part of a feature? Pick one, or On its own.' })).toBeDefined()
    expect(await band.find({ key: 'save' })).toBeUndefined()
    expect(await band.find({ key: 'parent:none' })).toBeDefined()
    expect(await band.find({ key: `parent:${menu.id}` })).toBeDefined()
    expect(await band.find({ key: `parent:${now.id}` })).toBeDefined()
    expect(await band.find({ key: 'parent:new' })).toBeDefined()
    await band.unmount()
  }
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: `parent:${menu.id}` })
  await band.press({ key: 'save' })
  await band.unmount()

  expect(seen.toasts).toEqual(['Queued: arrow keys (mid) · part of Menu parity'])
  expect(recordOf(mem).tasks.map(t => [t.title, t.state, t.branch, t.parentIds])).toEqual([
    ['Login', 'current', 'task/login', []],
    ['Menu parity', 'queued', null, []],
    ['arrow keys', 'queued', null, [menu.id]],
  ])
  expect(mem.runs.slice(runs).filter(isBranchRun)).toEqual([])
  expect([seen.clears, seen.prompts]).toEqual([0, []])
})

test('with no feature active, unrelated work is on its own and Save files it as before', async ($, on) => {
  const now = makeTask({ title: 'Login', state: 'current', branch: 'task/login' })
  const { mem } = await startSession($, on, {
    file: record({ tasks: [now] }),
    reply: '{"kind":"new","intent":"improving","title":"CI cache","difficulty":"light","parent":"none"}',
  })
  await $.prompt.submit({ text: 'fix the CI cache', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: /Is it part of a feature/ })).toBeUndefined()
  expect((await band.find({ key: 'parent:none' }))?.text).toContain('On its own')
  await band.press({ key: 'save' })
  await band.unmount()
  expect(recordOf(mem).tasks.map(t => [t.title, t.parentIds])).toEqual([
    ['Login', []],
    ['CI cache', []],
  ])
})

test('New feature… names a feature, and Save files it with the task under it', async ($, on) => {
  const now = makeTask({ title: 'Login', state: 'current', branch: 'task/login' })
  const { mem } = await startSession($, on, {
    file: record({ tasks: [now] }),
    reply: '{"kind":"new","intent":"improving","title":"Arrow keys","difficulty":"light","parent":"none"}',
  })
  await $.prompt.submit({ text: 'add arrow keys', wait: false, origin: { kind: 'composer' } })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'parent:new' })
  expect(await band.find({ key: 'save' })).toBeUndefined()
  await band.input({ key: 'feature-title', text: 'Menu parity' })
  await band.press({ key: 'save' })
  await band.unmount()

  const tasks = recordOf(mem).tasks
  const feature = tasks.find(t => t.title === 'Menu parity')
  expect(feature?.parentIds).toEqual([])
  expect(tasks.find(t => t.title === 'Arrow keys')?.parentIds).toEqual([feature?.id])
  expect(tasks.find(t => t.id === now.id)?.state).toBe('current')
})

test('/feature sets the active feature, the backlog names it, and Clear or the row’s button clears it', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity' })
  const { mem } = await startSession($, on, { file: record({ tasks: [menu] }) })

  const answer = await $.command.run({ command: 'feature', args: 'menu parity', ...COMMAND })
  expect(answer.text).toBe('Active feature: Menu parity. New tasks that belong to it are offered under it.')
  expect(recordOf(mem).feature).toBe(menu.id)

  const ui = await mountView($, 'terminal', 'backlog')
  expect(await ui.find({ type: 'Text', text: /◆ Active feature: Menu parity/ })).toBeDefined()
  await ui.press({ key: 'feature:clear' })
  expect(recordOf(mem).feature).toBeNull()
  expect(await ui.find({ type: 'Text', text: /Active feature:/ })).toBeUndefined()

  await ui.press({ key: `row:${menu.id}` })
  await ui.press({ key: `feature:${menu.id}` })
  expect(recordOf(mem).feature).toBe(menu.id)
  expect((await ui.find({ key: `feature:${menu.id}` }))?.text).toBe('Active feature •')
  await ui.press({ key: `feature:${menu.id}` })
  expect(recordOf(mem).feature).toBeNull()
  await ui.unmount()
})

test('/brew with a feature active files no task and leaves the feature, the task and its branch alone', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity', state: 'current', branch: 'task/menu-parity' })
  const { seen, mem, clock } = await startSession($, on, { file: record({ tasks: [menu], feature: menu.id }), reply: NEW_REPLY })
  const runs = mem.runs.length

  await $.command.run({ command: 'brew', args: 'add a test for the menu parity feature', ...COMMAND })
  await clock.settle()
  await runTurn($, clock, 'add a test for the menu parity feature')

  expect(seen.forks).toBe(0)
  expect(recordOf(mem).tasks.map(t => [t.title, t.state, t.branch, t.parentIds])).toEqual([
    ['Menu parity', 'current', 'task/menu-parity', []],
  ])
  expect(recordOf(mem).feature).toBe(menu.id)
  expect(mem.runs.slice(runs).filter(isBranchRun)).toEqual([])
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ key: 'save' })).toBeUndefined()
  await band.unmount()
})

test('Current task: the feature it is part of, how far that is, and Part of… from there', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity' })
  const keys = makeTask({ title: 'Keys hint', parentIds: [menu.id], state: 'current', branch: 'task/keys-hint' })
  const close = makeTask({ title: 'Close button', parentIds: [menu.id], state: 'done' })
  await startSession($, on, { file: record({ tasks: [menu, keys, close] }) })
  const ui = await mountView($, 'terminal', 'current')

  expect(await ui.find({ type: 'Text', text: /◆ part of Menu parity · 1\/2 done ▰▰▰▱▱ · 1 in progress/ })).toBeDefined()
  expect(await ui.find({ key: `feature:${keys.id}` })).toBeUndefined()
  await ui.press({ key: `part-of:${keys.id}` })
  expect(await ui.find({ type: 'Text', text: /Which feature is Keys hint part of\?/ })).toBeDefined()
  await ui.press({ key: 'part-of-cancel' })
  expect(await ui.find({ key: 'done' })).toBeDefined()
  await ui.unmount()
})

test('features and their tasks are all there after a restart, the active feature too', async ($, on) => {
  const menu = makeTask({ title: 'Menu parity' })
  const keys = makeTask({ title: 'Keys hint', parentIds: [menu.id] })
  const now = makeTask({ title: 'Login', state: 'current', branch: 'task/login' })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [now, menu, keys], feature: menu.id }) })
  // The message names the feature, so it is picked.
  await $.command.run({ command: 'steep', args: 'Arrows for menu parity', ...COMMAND })
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await band.press({ key: 'save' })
  await band.unmount()

  await $.session.start({ cwd: '/p', surface: 'terminal', isInteractive: true })
  await clock.settle()

  expect(recordOf(mem).feature).toBe(menu.id)
  expect(recordOf(mem).tasks.map(t => [t.title, t.parentIds])).toEqual([
    ['Login', []],
    ['Menu parity', []],
    ['Keys hint', [menu.id]],
    ['Arrows for menu parity', [menu.id]],
  ])
  const ui = await mountView($, 'terminal', 'backlog')
  expect(await ui.find({ type: 'Text', text: /◆ 0\/2 done/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /◆ Active feature: Menu parity/ })).toBeDefined()
  await ui.unmount()
})

// Runs whatever the guard lets through, so a test sees whether it did.
const passedOn = (on: On) => {
  const ran: string[] = []
  on('tool.call', (_, e) => {
    ran.push(e.tool)

    return { result: 'ran' } as never
  })

  return ran
}

test('in a realm made before Git modes the mod refuses a commit through Bash, naming propose_commit', async ($, on) => {
  const ran = passedOn(on)
  await startSession($, on)

  expect(await $.tool.call({ tool: 'Bash', command: 'git commit -m x' } as never)).toMatchObject({ deny: GUARD_TEXT.assisted })
  expect(ran).toEqual([])
})

test('in an Assisted realm the mod refuses a push through Monitor, naming propose_commit', async ($, on) => {
  const ran = passedOn(on)
  await startSession($, on, { file: record({ gitMode: 'assisted' }) })

  expect(await $.tool.call({ tool: 'Monitor', command: 'git push' } as never)).toMatchObject({ deny: GUARD_TEXT.assisted })
  expect(GUARD_TEXT.assisted).toContain('propose_commit')
  expect(ran).toEqual([])
})

test('in a Manual realm the mod still refuses a commit through Bash, in the plain words', async ($, on) => {
  const ran = passedOn(on)
  await startSession($, on, { file: record({ gitMode: 'manual' }) })

  expect(await $.tool.call({ tool: 'Bash', command: 'git commit -m x' } as never)).toMatchObject({
    deny: 'Queue-tea: commits and pushes are yours to make.',
  })
  expect(ran).toEqual([])
})

test('in a Manual realm the mod still refuses a push through Monitor, in the plain words', async ($, on) => {
  const ran = passedOn(on)
  await startSession($, on, { file: record({ gitMode: 'manual' }) })

  expect(await $.tool.call({ tool: 'Monitor', command: 'git push' } as never)).toMatchObject({
    deny: 'Queue-tea: commits and pushes are yours to make.',
  })
  expect(ran).toEqual([])
})

const HEAD_GIT = { 'git rev-parse HEAD': { stdout: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b\n' }, 'git symbolic-ref --short -q HEAD': { stdout: 'main\n' } }

test('propose_commit saves Claude’s proposal on the current task for Branches', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }), git: HEAD_GIT })

  const answer = await $.tool.call({ tool: 'mcp__queue-tea__propose_commit', message: 'fixed the retry button', files: ['src/retry.ts'] } as never)

  expect(JSON.stringify(answer)).toContain(PROPOSAL_TEXT.saved(1))
  expect(recordOf(mem).tasks[0]?.commitProposal).toEqual({
    message: 'fixed the retry button',
    files: ['src/retry.ts'],
    head: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b',
    at: '2026-10-21T09:12:00+02:00',
  })
})

test('propose_commit refuses in a Manual realm and saves nothing', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { mem } = await startSession($, on, { file: record({ tasks: [task], gitMode: 'manual' }), git: HEAD_GIT })

  const answer = await $.tool.call({ tool: 'mcp__queue-tea__propose_commit', message: 'fixed the retry button', files: ['src/retry.ts'] } as never)

  expect(JSON.stringify(answer)).toContain(JSON.stringify(PROPOSAL_TEXT.manual).slice(1, -1))
  expect(recordOf(mem).tasks[0]?.commitProposal).toBeUndefined()
})

test('set_test_profile saves Tea-DD’s pick on the current task', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }) })

  const answer = await $.tool.call({ tool: 'mcp__queue-tea__set_test_profile', profile: 'deep', reason: 'a new tool' } as never)

  expect(JSON.stringify(answer)).toContain(PROFILE_TEXT.saved('deep'))
  expect(recordOf(mem).tasks[0]?.testProfile).toEqual({ id: 'deep', by: 'tea-dd', reason: 'a new tool' })
})

test('during a /brew turn set_test_profile records nothing; after it, it records again', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  const before = mem.files.get(FILE)

  await $.command.run({ command: 'brew', args: 'start the server', ...COMMAND })
  await clock.settle()
  await $.turn.start({ text: 'start the server', turnId: 't1' })
  const during = await $.tool.call({ tool: 'mcp__queue-tea__set_test_profile', profile: 'deep', reason: 'a new tool' } as never)
  expect(JSON.stringify(during)).toContain(PROFILE_TEXT.errand)
  expect(mem.files.get(FILE)).toBe(before)

  await $.turn.complete(TURN as never)
  await clock.settle()
  await $.tool.call({ tool: 'mcp__queue-tea__set_test_profile', profile: 'deep', reason: 'a new tool' } as never)
  expect(recordOf(mem).tasks[0]?.testProfile).toEqual({ id: 'deep', by: 'tea-dd', reason: 'a new tool' })
})

const NOTIFIED = '<task-notification>\n<task-id>bg-1</task-id>\n<status>completed</status>\n<summary>Background command "Run the tests" completed (exit code 0)</summary>\n</task-notification>'
const launchCheck = async ($: Engine, on: On) => {
  on('tool.call', () => ({ result: { stdout: 'Starting tests', backgroundTaskId: 'bg-1' } }) as never)
  const started = await startSession($, on, { file: record({ tasks: [makeTask({ title: 'Now', state: 'current' })] }) })
  await $.tool.call({ tool: 'Bash', command: 'npm test', run_in_background: true } as never)
  expect(recordOf(started.mem).tasks[0]?.step).toMatchObject({ kind: 'test', status: 'running', backgroundId: 'bg-1' })
  expect(recordOf(started.mem).tasks[0]?.waiting).toHaveLength(1)

  return started
}

test('a background check ends when its notification arrives, and the minutes waited count as in checks', async ($, on) => {
  const { mem, clock } = await launchCheck($, on)

  await clock.advance(10 * 60_000)
  await $.prompt.submit({ text: NOTIFIED, wait: false, origin: { kind: 'task-notification' } })
  await runTurn($, clock, NOTIFIED)

  const task = recordOf(mem).tasks[0]!
  expect(task.step).toMatchObject({ status: 'succeeded', finished: '2026-10-21T09:22:00+02:00' })
  expect(task.waiting).toBeUndefined()
  expect(task.minutesByDay).toEqual({ [DAY_ONE]: 10 })
  expect(task.minutesInChecks).toBe(10)
})

test("a typed prompt with a notification's text ends no background check", async ($, on) => {
  const { mem, clock } = await launchCheck($, on)

  await clock.advance(10 * 60_000)
  await $.prompt.submit({ text: NOTIFIED, wait: false, origin: { kind: 'composer' } })
  await clock.settle()

  const task = recordOf(mem).tasks[0]!
  expect(task.step).toMatchObject({ status: 'running', finished: null })
  expect(task.testPeriods).toBeUndefined()
})

test('the mod lets an ordinary command through', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  await startSession($, on)

  const result = (await $.tool.call({ tool: 'Bash', command: 'git status' } as never)) as { deny?: string }
  expect(result.deny).toBeUndefined()
})

test('the status line follows the record', async ($, on) => {
  const task = makeTask({ title: 'Now', state: 'current' })
  const { seen, clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  expect(seen.statuses.at(-1)).toMatch(/^Queue-tea: Now/)

  const ui = await mountView($, 'terminal', 'current')
  await ui.press({ key: 'back' })
  await clock.settle()

  expect(seen.statuses.at(-1)).toBeUndefined()
})

test('a Tea-DD run through the Agent tool counts at done', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false } })
  await startSession($, on, { file: record({ tasks: [task] }) })

  await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:tea-dd' } as never)

  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' }))).toContain('Rohan is asked')
})

test('a Tea-DD run that fails through the Agent tool does not count at done, and its failure is kept', async ($, on) => {
  on('tool.call', () => ({ isError: true, result: "Agent type 'queue-tea:tea-dd' not found" }) as never)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false } })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }) })

  await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:tea-dd' } as never)

  expect(recordOf(mem).tasks[0]?.helperUsage?.['tea-dd']).toMatchObject({ runs: 1, failed: 1, counted: 0 })
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' }))).toContain("hasn't run yet")
})

test("a helper run's duration and tokens from the Agent tool's answer are kept on the quest", async ($, on) => {
  on('tool.call', () => ({ result: { status: 'completed', totalDurationMs: 64_000, totalTokens: 23_500 } }) as never)
  // A profile that runs Chai-pter: before one is picked only Tea-DD starts.
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['chai-pter'], ran: [], reminded: false }, testProfile: { id: 'deep', by: 'tea-dd', reason: 'shared piece' } })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }) })

  await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:chai-pter' } as never)
  await $.tool.call({ tool: 'Agent', subagent_type: 'general-purpose' } as never)

  const saved = recordOf(mem).tasks[0]!
  expect(saved.helpers.ran).toEqual(['chai-pter'])
  expect(saved.helperUsage).toEqual({ 'chai-pter': { runs: 1, failed: 0, timed: 1, ms: 64_000, counted: 1, tokens: 23_500 } })
})

test('a helper run during /brew does not count', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false } })
  mock.session(on)
  const { clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  await $.command.run({ command: 'queue-tea', args: '', ...COMMAND })
  const ui = await mountView($, 'terminal', 'brew')
  await ui.input({ key: 'brew', text: 'run the tests' })
  await clock.settle()

  await $.turn.start({ text: 'run the tests', turnId: 't1' })
  await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:tea-dd' } as never)
  await $.turn.complete({ turnId: 't1' } as never)
  await clock.settle()

  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done' }))).toContain("hasn't run yet")
  await ui.unmount()
})

const everyHelper = () => ({ on: ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd'] as HelperId[], ran: [] as HelperId[], reminded: false })
const STANDARD = { id: 'standard', by: 'tea-dd', reason: 'a filter inside one feature' } as const
const DEEP = { id: 'deep', by: 'tea-dd', reason: 'a new tool' } as const
// What the tool answer carries when the mod turned the call away.
const isTurnedAway = (answer: unknown, reason: string) => JSON.stringify(answer).includes(JSON.stringify(reason).slice(1, -1))
const REPORTED = 'All 41 tests pass.\n\n```queue-tea-findings\n[{ "kind": "finding", "text": "41 passed." }, { "kind": "recommendation", "text": "Cover the restart." }]\n```'
// A subagent's turn ending, as the engine raises it.
const helperTurn = (agentId: string, reason: 'answer' | 'aborted', answer = REPORTED) => ({ answer, durationMs: 1, isAborted: reason === 'aborted', turnId: `turn-${agentId}`, agentId, reason }) as never
// The engine starting each subagent: its prompt kept, a new agent id each time.
const spawnsAgents = (on: On) => {
  const prompts: string[] = []
  on('agent.spawn', (_, e) => {
    prompts.push(e.prompt)

    return { model: 'sonnet', agentId: `agent-${prompts.length}` }
  })

  return prompts
}

test("a helper the quest's profile doesn't need is turned away before it starts, and isn't counted as a run", async ($, on) => {
  let started = 0
  on('tool.call', () => {
    started += 1

    return { result: 'ok' }
  }) as never
  const task = makeTask({ title: 'Quest filter', state: 'current', branch: 'task/quest-filter', helpers: everyHelper(), testProfile: STANDARD })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }) })

  const answer = await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:mocha-mockup' } as never)

  expect(isTurnedAway(answer, "Mocha Mockup didn't start: it isn't needed at Standard.")).toBe(true)
  expect(started).toBe(0)
  const saved = recordOf(mem).tasks[0]!
  expect(saved.helpers.ran).toEqual([])
  expect(saved.helperUsage).toBeUndefined()
})

test('a helper Rohan names in his message starts though the route skips it, until his next message', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const task = makeTask({ title: 'Quest filter', state: 'current', branch: 'task/quest-filter', helpers: everyHelper(), testProfile: STANDARD })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [task] }), reply: SAME_REPLY })
  const mocha = () => $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:mocha-mockup' } as never)

  await $.prompt.submit({ text: 'have Mocha Mockup sketch the filter first', wait: false, origin: { kind: 'composer' } })
  await clock.settle()
  expect(isTurnedAway(await mocha(), "didn't start")).toBe(false)
  expect(recordOf(mem).tasks[0]?.helpers.ran).toEqual(['mocha-mockup'])

  await $.prompt.submit({ text: 'now make it blue', wait: false, origin: { kind: 'composer' } })
  await clock.settle()
  expect(isTurnedAway(await mocha(), "Mocha Mockup didn't start: it isn't needed at Standard.")).toBe(true)
})

test("a quest helper starts with the quest's context, its answer is kept as its report, and done asks about its recommendation", async ($, on) => {
  const prompts = spawnsAgents(on)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: ['tea-dd'], reminded: false }, testProfile: DEEP })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [task] }) })

  expect(await $.agent.spawn({ prompt: 'Write the tests.', subagentType: 'queue-tea:tea-dd' } as never)).toMatchObject({ agentId: 'agent-1' })
  expect(prompts[0]?.startsWith('Write the tests.\n\n## From Queue-tea\nYou are working on the quest "Fix login". Your part: Write and run the tests')).toBe(true)
  expect(prompts[0]).toContain('Test profile: Deep: a new tool')

  await $.turn.complete(helperTurn('agent-1', 'answer'))
  await clock.settle()
  expect(recordOf(mem).tasks[0]?.helperReports).toEqual({
    'tea-dd': { state: 'reported', at: '2026-10-21T09:12:00+02:00', notes: [{ kind: 'finding', text: '41 passed.' }, { kind: 'recommendation', text: 'Cover the restart.' }] },
  })

  const turnedBack = await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done', checked: 'ran the tests' } as never)
  expect(JSON.stringify(turnedBack)).toContain('1. Tea-DD: Cover the restart.')
  await $.tool.call({ tool: 'mcp__queue-tea__task_looks_done', checked: 'ran the tests', recommendations: [{ implemented: true, evidence: 'the restart test passes' }] } as never)

  const ui = await mountView($, 'terminal', 'current')
  expect(await ui.find({ type: 'Text', text: 'Claude checked: Recommendations: 1 of 1 carried out. ran the tests' })).toBeDefined()
  await ui.unmount()
  expect(recordOf(mem).tasks[0]?.helperReports?.['tea-dd']?.notes[1]?.verdict).toEqual({ implemented: true, evidence: 'the restart test passes', at: '2026-10-21T09:12:00+02:00' })
})

test("another agent starts with its prompt as given, and an aborted helper or another agent's answer keeps no report", async ($, on) => {
  const prompts = spawnsAgents(on)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false }, testProfile: DEEP })
  const { mem, clock } = await startSession($, on, { file: record({ tasks: [task] }) })

  await $.agent.spawn({ prompt: 'Look around.', subagentType: 'general-purpose' } as never)
  await $.agent.spawn({ prompt: 'Write the tests.', subagentType: 'queue-tea:tea-dd' } as never)
  await $.turn.complete(helperTurn('agent-1', 'answer'))
  await $.turn.complete(helperTurn('agent-2', 'aborted'))
  await clock.settle()

  expect(prompts[0]).toBe('Look around.')
  expect(prompts[1]).toContain('## From Queue-tea')
  expect(recordOf(mem).tasks[0]?.helperReports).toBeUndefined()
})

test('a second run of a helper still working on the quest is turned away until its turn ends, aborted or answered', async ($, on) => {
  spawnsAgents(on)
  let started = 0
  on('tool.call', () => {
    started += 1

    return { result: 'ok' }
  }) as never
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['chai-pter', 'tea-dd'], ran: [], reminded: false }, testProfile: DEEP })
  const { clock } = await startSession($, on, { file: record({ tasks: [task] }) })
  const teaDd = () => $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:tea-dd' } as never)
  const RUNNING = "Tea-DD didn't start: a Tea-DD run is still working on this quest"

  await $.agent.spawn({ prompt: 'Write the tests.', subagentType: 'queue-tea:tea-dd' } as never)
  expect(isTurnedAway(await teaDd(), RUNNING)).toBe(true)
  expect(started).toBe(0)
  expect(isTurnedAway(await $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:chai-pter' } as never), "didn't start")).toBe(false)
  expect(started).toBe(1)

  await $.turn.complete(helperTurn('agent-1', 'aborted'))
  expect(isTurnedAway(await teaDd(), "didn't start")).toBe(false)

  await $.agent.spawn({ prompt: 'Cover the restart.', subagentType: 'queue-tea:tea-dd' } as never)
  expect(isTurnedAway(await teaDd(), RUNNING)).toBe(true)
  await $.turn.complete(helperTurn('agent-2', 'answer'))
  await clock.settle()
  expect(isTurnedAway(await teaDd(), "didn't start")).toBe(false)

  // Sent a message, the helper is at work again.
  await $.turn.start({ text: 'also the empty list', turnId: 'turn-agent-2b', agentId: 'agent-2' } as never)
  expect(isTurnedAway(await teaDd(), RUNNING)).toBe(true)
  await $.turn.complete(helperTurn('agent-2', 'answer'))
  await clock.settle()
  expect(isTurnedAway(await teaDd(), "didn't start")).toBe(false)
})

// The record the plugin reads from its store, handed back broken while
// `broken` is set, as a damaged store would: the rest of the session reads it whole.
const breaksRecordReads = (on: On) => {
  const reads = { broken: null as ((r: ProjectRecord) => unknown) | null }
  on('state.get', async (_, e, next) => {
    const answer = await next(e)
    const read = answer.value
    if (reads.broken === null || e.key !== 'record' || read?.value == null) return answer

    return { value: { ...read, value: reads.broken(read.value as ProjectRecord) } }
  })

  return reads
}
const failedLines = (logs: string[], what: string) => logs.filter(line => line.startsWith(`${what}: `))

test("a helper whose quest context can't be read starts with Claude's prompt as given, and the failure is logged", async ($, on) => {
  const prompts = spawnsAgents(on)
  const reads = breaksRecordReads(on)
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false }, testProfile: DEEP })
  const { seen } = await startSession($, on, { file: record({ tasks: [task] }) })

  // Which quest it is can't be read, then the quest's criteria can't.
  reads.broken = r => ({ ...r, tasks: 42 })
  expect(await $.agent.spawn({ prompt: 'Write the tests.', subagentType: 'queue-tea:tea-dd' } as never)).toMatchObject({ agentId: 'agent-1' })
  reads.broken = r => ({ ...r, tasks: r.tasks.map(t => ({ ...t, criteria: null })) })
  expect(await $.agent.spawn({ prompt: 'Cover the restart.', subagentType: 'queue-tea:tea-dd' } as never)).toMatchObject({ agentId: 'agent-2' })
  reads.broken = null

  expect(prompts).toEqual(['Write the tests.', 'Cover the restart.'])
  expect(failedLines(seen.logs, 'adding the quest context to a helper failed')).toHaveLength(2)
  await $.agent.spawn({ prompt: 'And the empty list.', subagentType: 'queue-tea:tea-dd' } as never)
  expect(prompts[2]).toContain('## From Queue-tea')
})

test("a helper whose quest can't be checked is not turned away: the call reaches the Agent tool, and the failure is logged", async ($, on) => {
  const reads = breaksRecordReads(on)
  let started = 0
  on('tool.call', () => {
    started += 1

    return { result: 'ok' }
  }) as never
  const task = makeTask({ title: 'Quest filter', state: 'current', branch: 'task/quest-filter', helpers: everyHelper(), testProfile: STANDARD })
  const { seen } = await startSession($, on, { file: record({ tasks: [task] }) })
  const mocha = () => $.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:mocha-mockup' } as never)

  // The quest is found, but its helpers can't be read for the check.
  reads.broken = r => ({ ...r, tasks: r.tasks.map(t => ({ ...t, helpers: null })) })
  const answer = await mocha()
  reads.broken = null

  expect(isTurnedAway(answer, "didn't start")).toBe(false)
  expect(started).toBe(1)
  expect(failedLines(seen.logs, 'the Agent tool hook for a quest helper failed')).toHaveLength(1)
  // Read whole, the same call is turned away: Standard doesn't need Mocha Mockup.
  expect(isTurnedAway(await mocha(), "Mocha Mockup didn't start: it isn't needed at Standard.")).toBe(true)
  expect(started).toBe(1)
})

test('a helper whose Agent tool call throws still fails to Claude, and the failed run is kept', async ($, on) => {
  on('tool.call', () => {
    throw new Error('the Agent tool stopped')
  }) as never
  const task = makeTask({ title: 'Fix login', state: 'current', branch: 'task/fix-login', helpers: { on: ['tea-dd'], ran: [], reminded: false }, testProfile: DEEP })
  const { mem } = await startSession($, on, { file: record({ tasks: [task] }) })

  await expect($.tool.call({ tool: 'Agent', subagent_type: 'queue-tea:tea-dd' } as never)).rejects.toThrow()

  expect(recordOf(mem).tasks[0]?.helperUsage?.['tea-dd']).toMatchObject({ runs: 1, failed: 1, counted: 0 })
})
