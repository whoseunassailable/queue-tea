import { describe, expect, it } from 'vitest'

import { answerLine, askFor, heardIn, saidLine } from './helper_talk'

const AGENT = 'queue-tea:tea-dd'
const line = (event: object) => JSON.stringify(event)
const asks = (tool_name: string, input: object, over: object = {}) => line({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name, input, ...over } })

describe('what Claude Code says while it talks with the app', () => {
  it('names the session, so it can be carried on', () => {
    expect(heardIn(line({ type: 'system', subtype: 'init', session_id: 's-1', agents: [AGENT] }), AGENT)).toEqual([{ kind: 'session', id: 's-1' }])
  })

  it('still notices a helper that is not installed', () => {
    expect(heardIn(line({ type: 'system', subtype: 'init', session_id: 's-1', agents: ['claude'] }), AGENT)).toContainEqual({ kind: 'missing' })
  })

  it('says when it has read a message', () => {
    expect(heardIn(line({ type: 'user', isReplay: true, message: { role: 'user', content: 'Hi' } }), AGENT)).toEqual([{ kind: 'took' }])
  })

  it('hands on what it writes between its steps, but not what a helper of its own writes', () => {
    const said = { type: 'assistant', message: { content: [{ type: 'text', text: 'Found it.' }] } }
    expect(heardIn(line(said), AGENT)).toEqual([{ kind: 'says', text: 'Found it.' }, { kind: 'doing', doing: { kind: 'thinking', target: null } }])
    expect(heardIn(line({ ...said, parent_tool_use_id: 't-1' }), AGENT)).not.toContainEqual(expect.objectContaining({ kind: 'says' }))
  })

  it('counts a file as changed only once the change went through', () => {
    const edit = line({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't-1', name: 'Edit', input: { file_path: 'D:\\p\\a.ts' } }] } })
    expect(heardIn(edit, AGENT)).toContainEqual({ kind: 'changes', id: 't-1', path: 'D:\\p\\a.ts' })
    const result = (is_error: boolean) => line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't-1', is_error }] } })
    expect(heardIn(result(false), AGENT)).toEqual([{ kind: 'ended', id: 't-1', isOk: true }])
    expect(heardIn(result(true), AGENT)).toEqual([{ kind: 'ended', id: 't-1', isOk: false }])
  })

  it('asks for permission with the whole command', () => {
    const command = `rm -rf build && ${'x'.repeat(300)}`
    expect(heardIn(asks('Bash', { command, description: 'Clear the build' }), AGENT)).toEqual([{ kind: 'asks', input: { command, description: 'Clear the build' }, ask: { id: 'r1', kind: 'permission', tool: 'Bash', what: command, why: 'Clear the build', detail: null, also: null, isCut: false } }])
  })

  it('takes a question back when Claude Code does', () => {
    expect(heardIn(line({ type: 'control_cancel_request', request_id: 'r1' }), AGENT)).toEqual([{ kind: 'takesBack', id: 'r1' }])
  })

  it('reports a request it does not know, so the helper does not wait for ever', () => {
    expect(heardIn(line({ type: 'control_request', request_id: 'r2', request: { subtype: 'something_new' } }), AGENT)).toEqual([{ kind: 'unknown', id: 'r2' }])
  })

  it('passes over a line that is not its own', () => {
    expect(heardIn('Warning: old sign-in', AGENT)).toEqual([])
    expect(heardIn('null', AGENT)).toEqual([])
  })
})

describe('a permission as a person reads it', () => {
  it('shows signs nobody sees, which could make a command read as another', () => {
    expect(askFor('r', 'Bash', { command: 'echo \u202egnp.exe\u200b' })).toMatchObject({ what: 'echo \\u{202e}gnp.exe\\u{200b}' })
    for (const sign of ['\u3164', '\u2800', '\u115f', '\u034f', '\u180e', '\u{e0101}', '\u00a0', '\u2003']) expect(askFor('r', 'Bash', { command: `a${sign}b` })).toMatchObject({ what: `a\\u{${sign.codePointAt(0)!.toString(16)}}b` })
  })

  it('shows a long command whole, and knows when one is too long to show', () => {
    expect(askFor('r', 'Bash', { command: 'x'.repeat(9_000) })).toMatchObject({ what: 'x'.repeat(9_000), isCut: false })
    const cut = askFor('r', 'Bash', { command: 'x'.repeat(63_000) }) as { what: string; isCut: boolean }
    expect(cut.what).toMatch(/^3,000 more characters are not shown\.\nx{60000}$/)
    expect(cut.isCut).toBe(true)
    // What a file would hold may be cut: its name and size are what is agreed to.
    expect(askFor('r', 'Write', { file_path: 'a', content: 'x'.repeat(63_000) })).toMatchObject({ isCut: false })
  })

  it('shows what would change in a file', () => {
    expect(askFor('r', 'Edit', { file_path: '/p/a.ts', old_string: 'one\ntwo', new_string: 'three' })).toMatchObject({ what: '/p/a.ts', detail: '- one\n- two\n+ three' })
    expect(askFor('r', 'Write', { file_path: '/p/b.ts', content: 'new' })).toMatchObject({ what: '/p/b.ts', detail: 'new' })
  })

  it('shows everything a tool it does not know was given', () => {
    expect(askFor('r', 'mcp__x__send', { to: 'a' })).toMatchObject({ tool: 'mcp__x__send', what: 'mcp__x__send', detail: null, also: '{\n  "to": "a"\n}' })
  })

  it('leaves out nothing that stands beside the command or the file', () => {
    const also = (tool: string, input: Record<string, unknown>) => JSON.parse((askFor('r', tool, input) as { also: string }).also) as unknown
    expect(also('Bash', { command: 'npm test', description: 'Test', dangerouslyDisableSandbox: true })).toEqual({ dangerouslyDisableSandbox: true })
    expect(also('mcp__db', { command: 'status', then: 'drop table users' })).toEqual({ then: 'drop table users' })
    expect(also('Edit', { file_path: 'a', old_string: 'x', new_string: 'y', replace_all: true })).toEqual({ replace_all: true })
    expect(also('Odd', { file_path: 'a', notebook_path: 'b', description: 3 })).toEqual({ notebook_path: 'b', description: 3 })
  })

  it("hands on the helper's own questions with their choices", () => {
    const question = { question: 'Which one?', header: 'Pick', multiSelect: false, options: [{ label: 'A', description: 'The first' }, { label: 'B', description: 'The second' }] }
    expect(askFor('r', 'AskUserQuestion', { questions: [question] })).toEqual({ id: 'r', kind: 'question', questions: [{ question: 'Which one?', header: 'Pick', isMany: false, options: [{ label: 'A', description: 'The first' }, { label: 'B', description: 'The second' }] }] })
  })

  it('treats questions it cannot read as a permission, so they are not lost', () => {
    expect(askFor('r', 'AskUserQuestion', { questions: 'odd' }).kind).toBe('permission')
  })
})

describe('what the app says back', () => {
  it('sends words as one line, whatever is in them', () => {
    const sent = saidLine('two\nlines')
    expect(sent.endsWith('\n')).toBe(true)
    expect(sent.trimEnd()).not.toContain('\n')
    expect(JSON.parse(sent)).toMatchObject({ type: 'user', message: { role: 'user', content: 'two\nlines' } })
  })

  it('allows exactly what was asked for, or says no', () => {
    expect(JSON.parse(answerLine('r1', { command: 'ls' }, { kind: 'allow' }))).toEqual({ type: 'control_response', response: { subtype: 'success', request_id: 'r1', response: { behavior: 'allow', updatedInput: { command: 'ls' } } } })
    expect(JSON.parse(answerLine('r1', { command: 'ls' }, { kind: 'deny' })).response.response).toMatchObject({ behavior: 'deny' })
  })

  it("puts each answer under the helper's own question", () => {
    const input = { questions: [{ question: 'Which?' }, { question: 'When?' }] }
    expect(JSON.parse(answerLine('r1', input, { kind: 'said', answers: ['A', 'Now'] })).response.response).toEqual({ behavior: 'allow', updatedInput: { ...input, answers: { 'Which?': 'A', 'When?': 'Now' } } })
  })
})
