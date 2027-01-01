import type { ShellChoice } from '../../../../shared/terminal'
import { childEnv } from '../../../core/programs'

export type Shell = ShellChoice & { file: string; args: string[] }
// How to look a program up: its full path, or null when this computer has none.
export type FindProgram = (name: string) => Promise<string | null>

const WINDOWS: readonly (ShellChoice & { program: string; args: string[] })[] = [
  { id: 'pwsh', name: 'PowerShell 7', program: 'pwsh.exe', args: ['-NoLogo'] },
  { id: 'powershell', name: 'Windows PowerShell', program: 'powershell.exe', args: ['-NoLogo'] },
  { id: 'cmd', name: 'Command Prompt', program: 'cmd.exe', args: [] },
  { id: 'git-bash', name: 'Git Bash', program: 'C:\\Program Files\\Git\\bin\\bash.exe', args: ['--login', '-i'] },
]
const POSIX: readonly (ShellChoice & { program: string })[] = [
  { id: 'zsh', name: 'Zsh', program: '/bin/zsh' },
  { id: 'bash', name: 'Bash', program: '/bin/bash' },
  { id: 'fish', name: 'Fish', program: 'fish' },
]
// A login shell, so an app opened from the Dock still gets the person's PATH.
const LOGIN = ['-l']

// The shells this computer has, the one to open first at the front.
export const shellsOn = async (platform: NodeJS.Platform, own: string | undefined, find: FindProgram): Promise<Shell[]> => {
  const known = platform === 'win32' ? WINDOWS : POSIX.map(shell => ({ ...shell, args: LOGIN }))
  const found = await Promise.all(known.map(async ({ program, ...shell }) => ({ ...shell, file: await find(program) })))
  const shells = found.flatMap(shell => (shell.file === null ? [] : [{ ...shell, file: shell.file }]))
  if (platform === 'win32' || own === undefined || own === '') return shells
  const name = own.split('/').pop() ?? own
  const mine = shells.find(shell => shell.id === name)

  return mine !== undefined ? [mine, ...shells.filter(shell => shell !== mine)] : [{ id: name, name, file: own, args: LOGIN }, ...shells]
}

// What such a shell writes once the program in the line is over: an order no
// terminal knows, so nothing of it is drawn.
export const LEFT = '\x1b]7717;queue-tea;left\x07'

// A shell that runs one line first and then stays, so an error can be read.
export const lineArgs = (platform: NodeJS.Platform, shell: Shell, line: string): string[] =>
  platform === 'win32' ? ['-NoLogo', '-NoProfile', '-NoExit', '-EncodedCommand', Buffer.from(`try { ${line} } finally { [Console]::Write([char]27 + ']7717;queue-tea;left' + [char]7) }`, 'utf16le').toString('base64')] : [...LOGIN, '-i', '-c', `${line}; printf '\\033]7717;queue-tea;left\\007'; exec '${shell.file.replaceAll("'", "'\\''")}' -l`]

// What a shell inherits. Electron's own switches would make the programs
// started in it behave as part of this app.
export const shellEnv = (env: NodeJS.ProcessEnv): Record<string, string> => ({
  ...Object.fromEntries(Object.entries(childEnv(env)).filter((pair): pair is [string, string] => pair[1] !== undefined && !/^(ELECTRON_|QUEUE_TEA_|CLAUDECODE$|CLAUDE_CODE_)/.test(pair[0]))),
  TERM_PROGRAM: INSIDE_PROGRAM,
  COLORTERM: 'truecolor',
})

// What a session started here says its terminal is, so it can be found again.
export const INSIDE_PROGRAM = 'queue-tea'
