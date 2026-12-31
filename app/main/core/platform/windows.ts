import type { OutsideTerminal } from '../../../shared/engine_api'
import { FORWARD_FOUND, FORWARD_MISSING } from './mac'

// mac.ts's launch lines for Windows: PowerShell in place of the shell and
// AppleScript. A window is found by its title, the realm's path, since a
// Windows session file has no tty.

// One word to PowerShell, whatever the folder is called. PowerShell reads
// ‘ ’ ‚ ‛ as ' too, so each is doubled the same way.
const literal = (text: string): string => `'${text.replace(/['\u2018\u2019\u201A\u201B]/g, '$&$&')}'`
// -LiteralPath, so a folder named with [ ] isn't read as a wildcard.
const inFolder = (path: string): string => `Set-Location -LiteralPath ${literal(path)} -ErrorAction Stop`
// The .cmd shim npm installs, not its .ps1, which the default execution policy blocks.
const application = (name: string): string => `(Get-Command ${name} -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source`

// Claude Code would retitle the window, and the title is how it is found again.
export const claudeLine = (path: string): string => `${inFolder(path)}; $env:CLAUDE_CODE_DISABLE_TERMINAL_TITLE = '1'; & ${application('claude')}`

// Windows PowerShell 5.1 strips the " inside arguments to a native program,
// which breaks a brief and Codex's TOML, so node passes the exact argv, read
// from the environment. 5.1 wraps this script in " too: it holds none.
const runCodex = [
  "const fs=require('node:fs'),path=require('node:path');",
  'const exe=process.env.QUEUE_TEA_CODEX_EXE;',
  "const npm=path.join(path.dirname(exe),'node_modules','@openai','codex','bin','codex.js');",
  "const shim=path.extname(exe).toLowerCase()==='.cmd';",
  "if(shim&&!fs.existsSync(npm))throw Error('Cannot locate the npm Codex entry point');",
  'const args=JSON.parse(process.env.QUEUE_TEA_CODEX_ARGS);',
  'delete process.env.QUEUE_TEA_CODEX_ARGS;delete process.env.QUEUE_TEA_CODEX_EXE;',
  "const child=require('node:child_process').spawn(shim?process.execPath:exe,shim?[npm,...args]:args,{stdio:'inherit'});",
  "child.on('error',error=>{console.error(error.message);process.exitCode=1});",
  "child.on('exit',code=>{process.exitCode=code??1});",
].join('')

// Codex's own sandbox and approvals, as on the Mac; the brief is a PowerShell
// expression. An empty title list keeps Codex from retitling the window.
const codex = (path: string, brief: string, args: string[]): string => {
  const options = ['--sandbox', 'workspace-write', '--ask-for-approval', 'on-request', '-c', 'tui.terminal_title=[]', ...args, '--'].map(literal).join(', ')

  return `${inFolder(path)}; $env:QUEUE_TEA_CODEX_EXE = ${application('codex')}; $env:QUEUE_TEA_CODEX_ARGS = ConvertTo-Json -Compress -InputObject @(${options}, ${brief}); try { & node.exe -e ${literal(runCodex)} } finally { Remove-Item Env:QUEUE_TEA_CODEX_EXE, Env:QUEUE_TEA_CODEX_ARGS -ErrorAction SilentlyContinue }`
}

export const codexLine = (path: string, briefFile: string, args: string[] = []): string =>
  codex(path, `([string](Get-Content -Raw -Encoding UTF8 -LiteralPath ${literal(briefFile)} -ErrorAction Stop))`, args)

// For copying when the brief file couldn't be written: pasted, it needs no file.
export const codexPasteLine = (path: string, brief: string, args: string[] = []): string => codex(path, literal(brief), args)

const encoded = (script: string): string => Buffer.from(script, 'utf16le').toString('base64')

const powershell = (script: string): string[] => ['powershell.exe', '-NoProfile', '-EncodedCommand', encoded(`$ErrorActionPreference = 'Stop'; ${script}`)]

// Code.exe, beside the code.cmd shim's bin folder, started directly: through
// the shim, cmd.exe would read a & or | in the folder's name as a command.
// The path is quoted for Code.exe's argv; a trailing \ is doubled so it can't
// escape the closing quote. A Windows path holds no ".
const openVsCode = (path: string): string[] =>
  powershell(`$code = Join-Path (Split-Path (Split-Path ${application('code')})) 'Code.exe'; [void][System.Diagnostics.Process]::Start($code, ${literal(`"${path.replace(/\\$/, '\\\\')}"`)})`)

// A new PowerShell window running the line in the project, titled with its
// path. -NoExit keeps an error on screen, as Terminal does on the Mac. No
// -WorkingDirectory: it reads [ ] as a wildcard, and the line moves there itself.
export const openLineArgv = (terminal: OutsideTerminal, path: string, shellLine: string): string[] => {
  if (terminal === 'vscode') return openVsCode(path)
  const inner = encoded(`$Host.UI.RawUI.WindowTitle = ${literal(path)}; ${shellLine}`)

  return powershell(`Start-Process -FilePath powershell.exe -ArgumentList '-NoLogo -NoProfile -NoExit -EncodedCommand ${inner}'`)
}

// UI Automation names a window as Windows draws a label: an & marking a
// shortcut key is dropped, and && reads as &.
const automationName = (title: string): string => title.replace(/&(.?)/g, '$1')

// Brings forward the window titled with the path, printing found or missing.
// Every top-level window is searched: Windows Terminal owns all its windows in
// one process, so a process's main window would show only one of them. Once an
// exact title is found, AppActivate takes that one first; UI Automation can't
// focus a Windows Terminal window.
export const bringForwardArgv = (terminal: OutsideTerminal, path: string, _tty: string | null = null): string[] => {
  if (terminal === 'vscode') return openVsCode(path)

  return powershell([
    'Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes',
    '$ui = [System.Windows.Automation.AutomationElement]',
    `$titled = New-Object System.Windows.Automation.PropertyCondition($ui::NameProperty, ${literal(automationName(path))})`,
    '$window = $ui::RootElement.FindFirst([System.Windows.Automation.TreeScope]::Children, $titled)',
    '$shown = $null',
    "if ($window -and $window.TryGetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern, [ref]$shown) -and $shown.Current.WindowVisualState -eq 'Minimized') { $shown.SetWindowVisualState('Normal') }",
    `if ($window -and (New-Object -ComObject WScript.Shell).AppActivate(${literal(path)})) { '${FORWARD_FOUND}' } else { '${FORWARD_MISSING}' }`,
  ].join('; '))
}
