import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { runningIn } from './children'
import { startPtyFrom } from './pty'

const startPty = startPtyFrom(join(__dirname, '../../../../node_modules/node-pty'))
const isWindows = process.platform === 'win32'
const [file, args] = isWindows ? ['cmd.exe', []] : ['/bin/sh', []]
const env = Object.fromEntries(Object.entries(process.env).filter((pair): pair is [string, string] => pair[1] !== undefined))

// The one test that starts a real shell: the rest of the feature uses a fake.
describe('a real terminal', () => {
  it('runs what is typed, says what works in it, and gives the exit code', async () => {
    const log = createLogger('dev', () => {})
    const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
    let text = ''
    let ended: (exitCode: number) => void = () => {}
    const end = new Promise<number>(resolve => { ended = resolve })
    const pty = startPty({ file, args: [...args], folder: tmpdir(), env, columns: 100, rows: 30 }, piece => { text += piece }, ended)
    const seen = async (what: string) => expect.poll(() => text, { timeout: 15_000 }).toContain(what)
    pty.write('echo tea-%RANDOM:~0,0%ready\r'.replace(isWindows ? '' : '%RANDOM:~0,0%', ''))
    await seen('tea-ready')
    expect(await runningIn(host, log, process.platform, pty.pid, tmpdir())).toEqual([])
    pty.resize(80, 24)
    pty.write(isWindows ? 'ping -n 30 127.0.0.1\r' : 'sleep 30\r')
    await expect.poll(() => runningIn(host, log, process.platform, pty.pid, tmpdir()), { timeout: 20_000 }).toEqual([isWindows ? 'PING.EXE' : 'sleep'])
    pty.write('\u0003')
    pty.write('exit 3\r')
    expect(await end).toBe(3)
  }, 45_000)
})
