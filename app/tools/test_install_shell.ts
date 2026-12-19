// Run the macOS installer in a disposable Applications folder. Only the
// test harness uses Git for Windows' shell and handles CRLF checkouts.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const windows = process.platform === 'win32'

export const runInstallScript = async (script: string, cwd: string, bin: string, env: NodeJS.ProcessEnv) => {
  const shell = windows
    ? join((await exec('git', ['--exec-path'])).stdout.trim(), '../../..', 'bin/sh.exe')
    : '/bin/sh'
  const text = (await readFile(script, 'utf8')).replace(/\r\n/g, '\n')
  const path = [bin, ...(windows ? [join(shell, '../../usr/bin')] : []), env.PATH].join(delimiter)
  return exec(shell, ['-c', text], { cwd, env: { ...env, PATH: path } })
}
