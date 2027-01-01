import { copyFile, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createLogger } from './logger'
import { nodeHost } from './node_host'
import { childEnv, onlyKnownPrograms } from './programs'
import { streamProcess } from './stream_process'

const NAME = 'NoDefaultCurrentDirectoryInExePath'
const log = createLogger('prod', () => {})
const host = nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' }))
const before = process.env[NAME]
let dir: string

beforeEach(async () => {
  dir = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-programs-')))
  // Claude Code's own shell sets it, which would hide the fault.
  delete process.env[NAME]
})
afterEach(async () => {
  if (before === undefined) delete process.env[NAME]
  else process.env[NAME] = before
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe.skipIf(process.platform !== 'win32')('a program lying in the project’s folder', () => {
  beforeEach(() => copyFile(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/where.exe'), join(dir, 'git.exe')))

  it('never runs in place of the one on this computer', async () => {
    onlyKnownPrograms('win32')

    expect((await host.run(['git', '--version'], dir)).stdout).toMatch(/^git version/)
    expect((await streamProcess(log, { argv: ['git', '--version'], cwd: dir })).stdout).toMatch(/^git version/)
  })

  it('is still found by what the person runs in a terminal or a check', () => {
    onlyKnownPrograms('win32')

    expect(Object.keys(childEnv(process.env))).not.toContain(NAME)
  })

  it('leaves the switch alone when the person set it', () => {
    process.env[NAME] = '1'
    onlyKnownPrograms('win32')

    expect(childEnv(process.env)[NAME]).toBe('1')
  })
})

describe('a project that brings its own git settings', () => {
  const run = promisify(execFile)
  const marker = () => join(dir, 'ran.txt').replaceAll('\\', '/')
  const mark = () => `echo ran > '${marker()}'; false`

  it('can’t have a command run by having its files listed', async () => {
    const repo = join(dir, 'repo')
    await mkdir(repo)
    await run('git', ['init', '-q'], { cwd: repo })
    await writeFile(join(repo, 'a.txt'), 'a')
    await run('git', ['config', 'core.fsmonitor', mark()], { cwd: repo })
    await host.run(['git', '--no-optional-locks', 'ls-files', '--others', '--exclude-standard', '-z'], repo)

    expect(await host.exists(marker())).toBe(false)
  })

  it('can’t pass its folder off as a repository of its own making', async () => {
    const bare = join(dir, 'bare')
    await mkdir(bare)
    await run('git', ['init', '-q', '--bare'], { cwd: bare })
    const ran = await host.run(['git', 'rev-parse', '--git-dir'], bare)

    expect(ran.exitCode).not.toBe(0)
  })
})
