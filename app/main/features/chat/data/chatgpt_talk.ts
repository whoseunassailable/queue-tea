import { win32 } from 'node:path'

import type { Logger } from '../../../core/logger'
import type { streamProcess } from '../../../core/stream_process'
import { checkPath } from '../../branches/domain/constants'
import { lineReader, parse } from '../../helpers/domain/helper_stream'
import { CLOUD_TALK, CloudProblem, isLimit, withRole } from './cloud_talk'
import type { CloudTalk } from './cloud_talk'

export type Program = { argv: string[]; env: NodeJS.ProcessEnv }

// What gives Codex hands of its own: commands, files, apps, a browser, the
// person's own hooks. Each is turned off, and a call to one fails.
const HANDS = ['shell_tool', 'unified_exec', 'code_mode_host', 'apps', 'plugins', 'hooks', 'browser_use', 'browser_use_external', 'in_app_browser', 'computer_use', 'image_generation', 'view_image', 'multi_agent', 'goals', 'memories', 'tool_suggest', 'skill_mcp_dependency_install', 'workspace_dependencies', 'sleep_tool'] as const

type CodexLine = { type?: unknown; message?: unknown; error?: { message?: unknown }; item?: { type?: unknown; text?: unknown } }

// ChatGPT as the chat's mind, through Codex, where the person is signed in to
// it: one run that keeps nothing and can do nothing but answer.
export const chatgptTalk = (d: { stream: typeof streamProcess; log: Logger; home: string; program: () => Promise<Program | null> }): CloudTalk => ({ system, prompt, signal, onText, onHeard }) =>
  withRole(d.home, 'chatgpt', system, async (cwd, file) => {
    const program = await d.program()
    if (program === null) throw new CloudProblem('missing', 'codex was not found')
    const env = { PATH: checkPath(d.home, process.env.PATH), ...program.env }
    let text: string | null = null
    let detail = ''
    let isHeard = false
    const lines = lineReader(line => {
      const event = parse(line) as CodexLine | null
      if (event === null) return
      if (!isHeard) onHeard()
      isHeard = true
      // It may say what it is about to do first; the last words are the answer.
      if (event.type === 'item.completed' && event.item?.type === 'agent_message' && typeof event.item.text === 'string') {
        text = event.item.text
        onText(text)
      } else if (event.type === 'turn.failed' || event.type === 'error') detail = String(event.error?.message ?? event.message ?? '')
    })
    const argv = [
      ...program.argv, 'exec', '--json', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check', '--no-subagents', '-s', 'read-only',
      '-c', `model_instructions_file="${file}"`, '-c', 'approval_policy="never"', '-c', 'web_search="disabled"', ...HANDS.flatMap(one => ['--disable', one]), '-',
    ]
    const ran = await d.stream(d.log, { argv, cwd, signal, input: prompt, timeoutMs: CLOUD_TALK.minutes * 60_000, env }, lines)
    if (ran.exitCode === 0 && text !== null) return text
    const said = `${detail} ${ran.stderr.slice(-2_000)}`.trim()
    if (signal.aborted) throw new CloudProblem('failed', 'stopped')
    if (/ENOENT/.test(said)) throw new CloudProblem('missing', said)
    if (isLimit(said)) throw new CloudProblem('limit', said)
    const login = await d.stream(d.log, { argv: [...program.argv, 'login', 'status'], cwd, signal, timeoutMs: 20_000, env })
    throw new CloudProblem(login.exitCode === 0 ? 'failed' : 'signedOut', `codex ended with exit ${ran.exitCode}: ${said}`)
  })

const WINDOWS_BUILDS: Partial<Record<NodeJS.Architecture, { name: string; triple: string }>> = { x64: { name: 'codex-win32-x64', triple: 'x86_64-pc-windows-msvc' }, arm64: { name: 'codex-win32-arm64', triple: 'aarch64-pc-windows-msvc' } }

// npm's codex on Windows is a .cmd, which no program can start directly, and
// Stop would end only the script behind it. So the program itself is looked for.
export const codexOn = (d: { platform: NodeJS.Platform; arch: NodeJS.Architecture; find: (name: string) => Promise<string | null>; exists: (path: string) => Promise<boolean>; node: string }) => async (): Promise<Program | null> => {
  if (d.platform !== 'win32') return { argv: ['codex'], env: {} }
  const found = await d.find('codex')
  if (found === null) return null
  if (/\.exe$/i.test(found)) return { argv: [found], env: {} }
  const modules = win32.join(win32.dirname(found), 'node_modules', '@openai')
  const build = WINDOWS_BUILDS[d.arch]
  for (const root of build === undefined ? [] : [win32.join(modules, 'codex', 'node_modules', '@openai', build.name), win32.join(modules, build.name)]) {
    const exe = win32.join(root, 'vendor', build?.triple ?? '', 'bin', 'codex.exe')
    if (await d.exists(exe)) return { argv: [exe], env: {} }
  }
  const script = win32.join(modules, 'codex', 'bin', 'codex.js')

  return (await d.exists(script)) ? { argv: [d.node, script], env: { ELECTRON_RUN_AS_NODE: '1' } } : null
}
