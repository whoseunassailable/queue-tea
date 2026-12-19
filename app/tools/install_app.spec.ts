import { runInstallScript } from './test_install_shell'
import { chmod, mkdir, mkdtemp, open, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = join(__dirname, 'install_app.sh')

// Run against a folder of its own, never the real /Applications.
describe('installing the app', () => {
  let folder: string

  // Writes what it was asked to a journal; pgrep's is there to show no one asks.
  const standIn = async (name: string) => {
    await mkdir(join(folder, 'bin'), { recursive: true })
    await writeFile(join(folder, 'bin', name), `#!/bin/sh\necho "${name} $*" >>"${join(folder, 'journal')}"\n`)
    await chmod(join(folder, 'bin', name), 0o755)
  }
  const install = () => runInstallScript(SCRIPT, folder, join(folder, 'bin'), { ...process.env, QUEUE_TEA_APPLICATIONS: join(folder, 'Applications').replaceAll('\\', '/') })

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'queue-tea-install-'))
  })
  afterEach(() => rm(folder, { recursive: true, force: true }))

  it('stops with no build, and says what to run', async () => {
    await expect(install()).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('npm run package') })
  })

  it('swaps the new copy in and retains the previous app for recovery', async () => {
    const apps = join(folder, 'Applications')
    await mkdir(join(folder, 'dist/mac-arm64/Queue-tea.app/Contents'), { recursive: true })
    await writeFile(join(folder, 'dist/mac-arm64/Queue-tea.app/Contents/Info.plist'), 'new')
    await mkdir(join(apps, 'Queue-tea.app/Contents'), { recursive: true })
    await writeFile(join(apps, 'Queue-tea.app/Contents/Info.plist'), 'old')
    await standIn('node')
    await standIn('lsregister')
    await standIn('pgrep')
    // Windows locks a directory with an open file. The Windows installer
    // waits for exit, while macOS also guarantees the open handle survives.
    const held = process.platform === 'win32' ? null : await open(join(apps, 'Queue-tea.app/Contents/Info.plist'), 'r')

    try {
      await install()
      expect(await readFile(join(apps, 'Queue-tea.app/Contents/Info.plist'), 'utf8')).toBe('new')
      if (held) expect((await held.readFile()).toString()).toBe('old')
    } finally {
      await held?.close()
    }
    const names = await readdir(apps)
    expect(names).toContain('Queue-tea.app')
    const previous = names.find(n => n.startsWith('.Queue-tea.app.previous-'))!
    expect(await readFile(join(apps, previous, 'Contents/Info.plist'), 'utf8')).toBe('old')
    expect(await readFile(join(folder, 'journal'), 'utf8')).toContain(`lsregister -f ${join(apps, 'Queue-tea.app').replaceAll('\\', '/')}\n`)
  })
})
