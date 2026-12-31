import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { packPty } from './pack_pty.mjs'

let home = ''
const files = ['package.json', 'LICENSE', 'binding.gyp', 'src/a.cc', 'lib/index.js', 'lib/index.js.map', 'lib/index.test.js', 'lib/worker/agent.js', 'prebuilds/darwin-arm64/pty.node', 'prebuilds/darwin-arm64/spawn-helper', 'prebuilds/win32-x64/conpty.node', 'prebuilds/win32-x64/conpty.pdb']
const listed = async () => (await readdir(join(home, 'out'), { recursive: true, withFileTypes: true })).filter(one => one.isFile()).map(one => join(one.parentPath, one.name).slice(join(home, 'out').length + 1).replaceAll('\\', '/')).sort()

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'queue-tea-pty-'))
  for (const path of files) {
    await mkdir(join(home, 'modules/node-pty', path, '..'), { recursive: true })
    await writeFile(join(home, 'modules/node-pty', path), path)
  }
})
afterEach(() => rm(home, { recursive: true, force: true }))

describe('packing the terminal’s native part', () => {
  it('takes what runs on this system, and nothing it was built from', async () => {
    await packPty(join(home, 'modules'), join(home, 'out'), 'win32')
    expect(await listed()).toEqual(['LICENSE', 'lib/index.js', 'lib/worker/agent.js', 'package.json', 'prebuilds/win32-x64/conpty.node'])
  })

  it('works through a linked node_modules, as an update has, and leaves nothing of the last build', async () => {
    await symlink(join(home, 'modules'), join(home, 'linked'), 'junction')
    await packPty(join(home, 'modules'), join(home, 'out'), 'win32')
    await packPty(join(home, 'linked'), join(home, 'out'), 'darwin')
    expect(await listed()).toEqual(['LICENSE', 'lib/index.js', 'lib/worker/agent.js', 'package.json', 'prebuilds/darwin-arm64/pty.node', 'prebuilds/darwin-arm64/spawn-helper'])
  })

  // Windows keeps no leave to run on a file, so there is nothing to see there.
  it.skipIf(process.platform === 'win32')('gives a Mac’s helper leave to run', async () => {
    await packPty(join(home, 'modules'), join(home, 'out'), 'darwin')
    expect((await stat(join(home, 'out/prebuilds/darwin-arm64/spawn-helper'))).mode & 0o111).toBe(0o111)
  })

  it('is shipped beside the archive, so node-pty is no dependency the packer would put in it', async () => {
    const read = (path: string) => readFile(join(__dirname, '..', path), 'utf8')
    expect(await read('electron-builder.base.yml')).toMatch(/- from: out\/pty\s+to: pty/)
    expect(JSON.parse(await read('package.json')).dependencies).toBeUndefined()
  })
})
