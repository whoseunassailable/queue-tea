import { describe, expect, it } from 'vitest'

import { INSIDE_PROGRAM, lineArgs, shellEnv, shellsOn } from './shells'

const has = (...names: string[]) => async (name: string) => (names.includes(name) ? (name.includes('/') || name.includes('\\') ? name : `C:\\bin\\${name}`) : null)

describe('the shells a computer has', () => {
  it('lists only the ones Windows really has, PowerShell 7 first', async () => {
    const shells = await shellsOn('win32', undefined, has('cmd.exe', 'pwsh.exe'))
    expect(shells.map(shell => [shell.id, shell.file])).toEqual([['pwsh', 'C:\\bin\\pwsh.exe'], ['cmd', 'C:\\bin\\cmd.exe']])
  })

  it('puts the person’s own shell first on a Mac', async () => {
    const shells = await shellsOn('darwin', '/bin/bash', has('/bin/zsh', '/bin/bash'))
    expect(shells.map(shell => shell.id)).toEqual(['bash', 'zsh'])
    expect(shells[0]?.args).toEqual(['-l'])
  })

  it('offers a shell it has never heard of when it is the person’s own', async () => {
    const shells = await shellsOn('linux', '/usr/bin/nu', has('/bin/bash'))
    expect(shells[0]).toEqual({ id: 'nu', name: 'nu', file: '/usr/bin/nu', args: ['-l'] })
  })
})

describe('a shell that runs one line first', () => {
  const shell = { id: 'zsh', name: 'Zsh', file: "/opt/o'dd/zsh", args: ['-l'] }

  it('hands Windows the line encoded, so no quote in it can break out', () => {
    const args = lineArgs('win32', shell, "Set-Location 'D:\\a b'; claude")
    expect(args.slice(0, 4)).toEqual(['-NoLogo', '-NoProfile', '-NoExit', '-EncodedCommand'])
    expect(Buffer.from(args[4] ?? '', 'base64').toString('utf16le')).toBe("try { Set-Location 'D:\\a b'; claude } finally { [Console]::Write([char]27 + ']7717;queue-tea;left' + [char]7) }")
  })

  it('stays open afterwards elsewhere, with the shell’s path quoted', () => {
    expect(lineArgs('darwin', shell, 'claude').at(-1)).toBe("claude; printf '\\033]7717;queue-tea;left\\007'; exec '/opt/o'\\''dd/zsh' -l")
  })
})

describe('what a shell inherits', () => {
  it('leaves out what is Queue-tea’s or Electron’s own, and says where it runs', () => {
    const env = shellEnv({ PATH: '/bin', ELECTRON_RUN_AS_NODE: '1', QUEUE_TEA_SHOTS: 'x', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CONFIG_DIR: '/mine', GONE: undefined })
    expect(env).toEqual({ PATH: '/bin', CLAUDE_CONFIG_DIR: '/mine', TERM_PROGRAM: INSIDE_PROGRAM, COLORTERM: 'truecolor' })
  })
})
