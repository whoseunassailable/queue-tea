import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it } from 'vitest'

import { writeWhole } from './disk'

let folder = ''
beforeEach(async () => { folder = await mkdtemp(join(tmpdir(), 'queue-tea-disk-')) })
afterEach(() => rm(folder, { recursive: true, force: true }))

it('leaves nothing half written behind when a file can\'t be put in its place', async () => {
  // A folder of that name, with something in it, can't be written over.
  await mkdir(join(folder, 'taken/in it'), { recursive: true })
  await expect(writeWhole(join(folder, 'taken'), 'x')).rejects.toThrow()
  expect(await readdir(folder)).toEqual(['taken'])
})

// A virus scanner or a backup holds a file for a moment on Windows, and
// nothing may take its place meanwhile.
it.skipIf(process.platform !== 'win32')('waits a moment for a file another program holds, and gives up on one that stays held', async () => {
  const path = join(folder, 'held.txt')
  await writeFile(path, 'old')
  const hold = async (ms: number) => {
    const holder = spawn('powershell.exe', ['-NoProfile', '-Command', `$f=[IO.File]::Open('${path}','Open','Read','Read'); 'held'; Start-Sleep -Milliseconds ${ms}; $f.Close()`], { stdio: ['ignore', 'pipe', 'ignore'] })
    await once(holder.stdout, 'data')

    return holder
  }
  await hold(300)
  await writeWhole(path, 'new')
  expect(await readFile(path, 'utf8')).toBe('new')
  const holder = await hold(20_000)
  await expect(writeWhole(path, 'newer')).rejects.toThrow()
  holder.kill()
  await once(holder, 'close')
  expect(await readFile(path, 'utf8')).toBe('new')
  expect((await readdir(folder)).filter(name => name.includes('tmp'))).toEqual([])
}, 30_000)
