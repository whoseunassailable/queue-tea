import { execFile, spawn } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearStaged, startApart, windowsInstallArgv } from './windows_install'

const run = promisify(execFile)

describe('installing the waiting build on Windows', () => {
  let folder: string
  beforeEach(async () => { folder = await mkdtemp(join(tmpdir(), 'queue-tea-install-')) })
  afterEach(async () => { await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }) })

  it('starts the installer itself, silently, to wait for this app and open the new one', () => {
    const setup = "C:\\Users\\o'brien\\Queue-tea Setup.exe"

    // No shell between them: PowerShell started without a console ends without running anything.
    expect(windowsInstallArgv(setup)).toEqual([setup, '--updated', '/S', '--force-run'])
  })

  it('starts a program that goes on after the app that started it has ended', async () => {
    const out = join(folder, 'ran')
    const program = join(folder, 'program.cjs')
    await writeFile(program, `setTimeout(() => require('node:fs').writeFileSync(${JSON.stringify(out)}, 'ran'), 700)`)
    const source = pathToFileURL(join(__dirname, 'windows_install.ts')).href
    // A parent that leaves the moment the program has started, as the app does.
    const parent = `import(${JSON.stringify(source)}).then(m => m.startApart(${JSON.stringify([process.execPath, program])})).then(() => process.exit(0))`

    await run(process.execPath, ['--input-type=module', '-e', parent])
    expect(await readdir(folder)).not.toContain('ran')

    await vi.waitFor(async () => expect(await readFile(out, 'utf8')).toBe('ran'), { timeout: 8_000, interval: 100 })
  })

  it('says so when the installer is gone, so the app stays open', async () => {
    await expect(startApart([join(folder, 'gone.exe')])).rejects.toThrow('ENOENT')
  })

  it.runIf(process.platform === 'win32')('clears the spent installer once it has ended, though it still runs at first', async () => {
    const staged = join(folder, 'staged')
    const setup = join(staged, 'Queue-tea Setup.exe')
    await mkdir(staged)
    // A small program of Windows itself that runs for two seconds.
    await copyFile(join(process.env.SystemRoot!, 'System32/PING.EXE'), setup)
    await writeFile(join(staged, 'provenance.json'), '{}')
    const installer = spawn(setup, ['-n', '3', '127.0.0.1'], { stdio: 'ignore' })
    await new Promise(yes => installer.once('spawn', yes))

    await clearStaged(staged)

    expect(await readdir(folder)).not.toContain('staged')
  })

  it('has nothing to clear when no build waits', async () => {
    await expect(clearStaged(join(folder, 'staged'))).resolves.toBeUndefined()
  })
})
