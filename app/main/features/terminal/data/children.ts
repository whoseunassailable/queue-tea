import type { Host } from '../../../../../hooks/core/host/host'
import type { Logger } from '../../../core/logger'

// ConPTY's own helper stands under every Windows shell, and isn't work.
const NOT_WORK = /^(conhost|OpenConsole)(\.exe)?$/i

// What runs in a shell right now, by name. Asked only when closing one, since
// Windows takes a moment to answer. A question that fails answers "something",
// so work is never ended unasked.
export const runningIn = async (host: Host, log: Logger, platform: NodeJS.Platform, pid: number, home: string): Promise<string[]> => {
  const argv = platform === 'win32'
    ? ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process -Filter 'ParentProcessId=${pid}' | ForEach-Object { $_.Name }`]
    : ['sh', '-c', `for p in $(pgrep -P ${pid}); do ps -o comm= -p "$p"; done`]
  const ran = await host.run(argv, home)
  if (ran.exitCode !== 0 && platform === 'win32') {
    log.warn(`asking what runs in a terminal failed: ${ran.stderr}`)

    return ['a program']
  }
  const names = ran.stdout.split(/\r?\n/).map(line => line.trim().split('/').pop() ?? '').filter(name => name !== '' && !NOT_WORK.test(name))

  return [...new Set(names)]
}
