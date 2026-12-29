import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { promisify } from 'node:util'

import { describe, expect, it } from 'vitest'

import { FORWARD_FOUND, FORWARD_MISSING } from './mac'
import { bringForwardArgv, claudeLine, codexLine, codexPasteLine, openLineArgv } from './windows'

const exec = promisify(execFile)

// PowerShell's -EncodedCommand is base64 of UTF-16LE.
const decoded = (base64: string): string => Buffer.from(base64, 'base64').toString('utf16le')
const scriptOf = (argv: string[]): string => decoded(argv[3]!)
// The command the new window runs, inside Start-Process's -ArgumentList.
const innerOf = (script: string): string => decoded(/-EncodedCommand ([A-Za-z0-9+/=]+)'/.exec(script)![1]!)
// The node script the Codex line hands to node -e, unquoted from PowerShell.
const nodeScriptOf = (line: string): string => /node\.exe -e '((?:[^']|'')*)'/.exec(line)![1]!.replace(/''/g, "'")

const REALM = 'D:\\p\\my realm'

describe('the line that starts Claude in PowerShell', () => {
  it('enters the folder by its literal path and runs the claude program, not a script', () => {
    const line = claudeLine(REALM)

    expect(line).toContain(`Set-Location -LiteralPath 'D:\\p\\my realm' -ErrorAction Stop`)
    expect(line).toContain('Get-Command claude -CommandType Application')
  })

  it('stops Claude Code retitling the window, before claude runs', () => {
    const line = claudeLine(REALM)

    expect(line).toContain(`$env:CLAUDE_CODE_DISABLE_TERMINAL_TITLE = '1'`)
    expect(line.indexOf('CLAUDE_CODE_DISABLE_TERMINAL_TITLE')).toBeLessThan(line.indexOf('Get-Command claude'))
  })

  it("doubles a ' in the path, so the folder stays one word", () => {
    expect(claudeLine("D:\\p\\o'brien")).toContain(`-LiteralPath 'D:\\p\\o''brien'`)
  })

  it('doubles each curly quote PowerShell also reads as a quote', () => {
    expect(claudeLine('D:\\p\\o\u2018b\u2019r\u201Ai\u201Ben')).toContain(`-LiteralPath 'D:\\p\\o\u2018\u2018b\u2019\u2019r\u201A\u201Ai\u201B\u201Ben'`)
  })
})

describe('opening a terminal on Windows', () => {
  it('Terminal starts a PowerShell window titled with the path, whose line moves into the folder itself', () => {
    const argv = openLineArgv('terminal', REALM, claudeLine(REALM))
    const script = scriptOf(argv)

    expect(argv.slice(0, 3)).toEqual(['powershell.exe', '-NoProfile', '-EncodedCommand'])
    expect(script).toContain('Start-Process -FilePath powershell.exe -ArgumentList')
    expect(script).toContain('-NoExit')
    expect(script).not.toContain('-WorkingDirectory')
    expect(innerOf(script)).toBe(`$Host.UI.RawUI.WindowTitle = 'D:\\p\\my realm'; ${claudeLine(REALM)}`)
  })

  // Start-Process reads [ ] in -WorkingDirectory as a wildcard, so the path never reaches it.
  it("opens a realm named with [ ] and ', with the ' doubled and only Set-Location -LiteralPath entering it", () => {
    const path = "D:\\p\\realm [codex] it's"
    const script = scriptOf(openLineArgv('terminal', path, claudeLine(path)))
    const inner = innerOf(script)

    expect(script).not.toContain('-WorkingDirectory')
    expect(script).not.toContain('[codex]')
    expect(inner).toContain(`WindowTitle = 'D:\\p\\realm [codex] it''s';`)
    expect(inner).toContain(`Set-Location -LiteralPath 'D:\\p\\realm [codex] it''s' -ErrorAction Stop`)
  })

  it('iTerm, which Windows has not, opens the same PowerShell window as Terminal', () => {
    expect(openLineArgv('iterm', REALM, claudeLine(REALM))).toEqual(openLineArgv('terminal', REALM, claudeLine(REALM)))
  })

  it('VS Code starts Code.exe beside the code shim on the quoted folder, not the line', () => {
    const script = scriptOf(openLineArgv('vscode', REALM, claudeLine(REALM)))

    expect(script).toContain(`Join-Path (Split-Path (Split-Path (Get-Command code -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source)) 'Code.exe'`)
    expect(script).toContain(`[System.Diagnostics.Process]::Start($code, '"D:\\p\\my realm"')`)
    expect(script).not.toContain('claude')
  })

  it('VS Code keeps a & in the folder inside the quotes, where no cmd.exe reads it', () => {
    expect(scriptOf(openLineArgv('vscode', 'D:\\R&D', ''))).toContain(`Start($code, '"D:\\R&D"')`)
  })

  it("VS Code doubles a drive root's trailing \\, so it can't escape the closing quote", () => {
    expect(scriptOf(openLineArgv('vscode', 'D:\\', ''))).toContain(`Start($code, '"D:\\\\"')`)
  })
})

describe('bringing a Windows terminal forward', () => {
  it('prints found or missing for the top-level window titled with the path', () => {
    const script = scriptOf(bringForwardArgv('terminal', REALM))

    expect(script).toContain(`PropertyCondition($ui::NameProperty, 'D:\\p\\my realm')`)
    expect(script).toContain('[System.Windows.Automation.TreeScope]::Children')
    expect(script).toContain(`AppActivate('D:\\p\\my realm')`)
    expect(script).not.toContain('MainWindowTitle')
    expect(script).toContain(`'${FORWARD_FOUND}'`)
    expect(script).toContain(`'${FORWARD_MISSING}'`)
    expect(script).not.toMatch(/claude|codex/)
  })

  it("looks for a realm named with [ ] and ' by its exact name, with the ' doubled", () => {
    const script = scriptOf(bringForwardArgv('terminal', "D:\\qt\\realm [codex] it's"))

    expect(script).toContain(`NameProperty, 'D:\\qt\\realm [codex] it''s')`)
    expect(script).toContain(`AppActivate('D:\\qt\\realm [codex] it''s')`)
  })

  it('looks for a realm named with & by the name UI Automation gives it, and activates it by its real title', () => {
    const script = scriptOf(bringForwardArgv('terminal', "D:\\qt\\R&D & co && more"))

    expect(script).toContain(`NameProperty, 'D:\\qt\\RD  co & more')`)
    expect(script).toContain(`AppActivate('D:\\qt\\R&D & co && more')`)
  })

  it('ignores the tty, which a Windows session file has not', () => {
    expect(bringForwardArgv('terminal', REALM, '/dev/ttys004')).toEqual(bringForwardArgv('terminal', REALM, null))
  })
})

const BRIEF_FILE = 'C:\\Users\\rohan\\.queue-tea\\briefs\\t-1.md'

describe('the line that opens Codex in PowerShell', () => {
  it('reads the brief file whole, as UTF-8, by its literal path', () => {
    expect(codexLine(REALM, BRIEF_FILE)).toContain(`Get-Content -Raw -Encoding UTF8 -LiteralPath 'C:\\Users\\rohan\\.queue-tea\\briefs\\t-1.md'`)
  })

  it('to paste, carries the brief inline and reads no file', () => {
    const line = codexPasteLine(REALM, "Don't push.\nLine two")

    expect(line).toContain(`'Don''t push.\nLine two'`)
    expect(codexPasteLine(REALM, 'Don\u2019t push.')).toContain(`'Don\u2019\u2019t push.'`)
    expect(line).not.toContain('Get-Content')
  })

  it("gives Codex its guard, no window titles, and Queue-tea's options, then -- before the brief", () => {
    expect(codexLine(REALM, BRIEF_FILE, ['-c', 'x=1'])).toContain(`@('--sandbox', 'workspace-write', '--ask-for-approval', 'on-request', '-c', 'tui.terminal_title=[]', '-c', 'x=1', '--', (`)
  })

  it('holds no " in the node script, which Windows PowerShell 5.1 would strip', () => {
    for (const line of [codexLine(REALM, BRIEF_FILE, ['-c', 'a="b"']), codexPasteLine(REALM, 'say "hi"')]) {
      expect(nodeScriptOf(line)).toContain('QUEUE_TEA_CODEX_ARGS')
      expect(nodeScriptOf(line)).not.toContain('"')
    }
  })

  describe('the node script, run by node', () => {
    // The arguments as Codex's codex.js gets them, through a fake npm install.
    const runScript = async (root: string, args: string[]) => {
      const { stdout } = await exec(process.execPath, ['-e', nodeScriptOf(codexPasteLine(REALM, 'unused'))], {
        cwd: root,
        env: { ...process.env, QUEUE_TEA_CODEX_EXE: join(root, 'codex.cmd'), QUEUE_TEA_CODEX_ARGS: JSON.stringify(args) },
      })

      return JSON.parse(stdout.trim())
    }

    it("hands a .cmd shim's codex.js the exact arguments, and keeps its own variables from Codex", async () => {
      const root = await mkdtemp(join(tmpdir(), 'queue-tea-codex-node-'))
      try {
        const bin = join(root, 'node_modules', '@openai', 'codex', 'bin')
        await mkdir(bin, { recursive: true })
        await writeFile(join(root, 'codex.cmd'), '@exit /b 99')
        await writeFile(join(bin, 'codex.js'), 'console.log(JSON.stringify({ args: process.argv.slice(2), leaked: Object.keys(process.env).filter(key => key.startsWith("QUEUE_TEA_CODEX")) }))')
        const args = ['--sandbox', 'workspace-write', '-c', 'mcp_servers.queue-tea.args=["C:\\\\Test Folder\\\\server.cjs"]', '--', 'Line one "quoted"\nLine two: $env:PATH & \'literal\' ☕']

        expect(await runScript(root, args)).toEqual({ args, leaked: [] })
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    })

    it("fails, and runs nothing, when a .cmd shim has no npm codex.js beside it", async () => {
      const root = await mkdtemp(join(tmpdir(), 'queue-tea-codex-node-'))
      try {
        await writeFile(join(root, 'codex.cmd'), '@exit /b 99')

        await expect(runScript(root, ['--'])).rejects.toThrow('Cannot locate the npm Codex entry point')
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    })
  })

  // The whole way on Windows: PowerShell, then node, then npm's codex.cmd.
  it.runIf(process.platform === 'win32')('hands the exact brief and MCP options to the npm Codex entry point, from a file and pasted', async () => {
    const root = await mkdtemp(join(tmpdir(), "queue-tea's [workspace] "))
    try {
      const bin = join(root, 'node_modules', '@openai', 'codex', 'bin')
      await mkdir(bin, { recursive: true })
      await writeFile(join(root, 'codex.cmd'), '@exit /b 99')
      await writeFile(join(bin, 'codex.js'), 'console.log(JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2) }))')
      const brief = 'Line one "quoted"\nLine two: $env:PATH & \'literal\' ☕'
      const options = ['-c', 'mcp_servers.queue-tea.args=["C:\\\\Test Folder\\\\server.cjs"]']
      const briefFile = join(root, 'brief.md')
      await writeFile(briefFile, brief)
      for (const line of [codexLine(root, briefFile, options), codexPasteLine(root, brief, options)]) {
        const encoded = Buffer.from(line, 'utf16le').toString('base64')
        const { stdout, stderr } = await exec('powershell.exe', ['-NoProfile', '-EncodedCommand', encoded], {
          env: { ...process.env, PATH: root + delimiter + process.env.PATH },
        })

        expect(stdout.trim(), stderr).not.toBe('')
        expect(JSON.parse(stdout.trim())).toEqual({
          cwd: root,
          args: ['--sandbox', 'workspace-write', '--ask-for-approval', 'on-request', '-c', 'tui.terminal_title=[]', ...options, '--', brief],
        })
      }
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
