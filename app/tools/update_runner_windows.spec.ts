import { execFile } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readUpdate, runUpdates } from './update_runner.mjs'
import type { PublishedRequest } from './update_runner.mjs'

const exec = promisify(execFile)
const integration = process.env.QUEUE_TEA_GIT_TESTS === '1' ? describe : describe.skip

// A real repository; the build commands are stand-ins that write what a
// Windows package would, so no packages and no network.
integration('Windows updates after an acknowledged push', () => {
  let folder: string; let repo: string; let state: string; let target: string; let running: string
  let commands: string[]; let corrupt: boolean; let first: string
  const env = () => ({ ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(folder, 'gitconfig') })
  const git = async (cwd: string, ...args: string[]) => (await exec('git', args, { cwd, env: env() })).stdout.trim()
  const commit = async (text: string, version = '1.5.2', name = 'queue-tea-app') => {
    await writeFile(join(repo, 'app/package.json'), JSON.stringify({ name, productName: 'Queue-tea', version }))
    await writeFile(join(repo, 'app/source.txt'), text)
    await git(repo, 'add', '.'); await git(repo, 'commit', '-m', text)
    return git(repo, 'rev-parse', 'HEAD')
  }
  const command = async (argv: string[], cwd: string, buildEnv: NodeJS.ProcessEnv) => {
    commands.push(argv.join(' '))
    if (argv[2] === 'package:win') {
      const resources = join(cwd, 'dist/win-unpacked/resources')
      await mkdir(resources, { recursive: true })
      const provenance = JSON.parse(await readFile(buildEnv.QUEUE_TEA_RELEASE_CONTEXT!, 'utf8'))
      if (corrupt) provenance.commit = '0'.repeat(40)
      await writeFile(join(resources, 'provenance.json'), JSON.stringify(provenance))
      await writeFile(join(cwd, 'dist/Queue-tea Setup 1.6.0.exe'), 'installer')
    }
  }
  const request = async (): Promise<PublishedRequest> => {
    return { repo, branch: 'main', remote: 'origin', commit: await git(repo, 'rev-parse', 'HEAD'),
      repository: await realpath(await git(repo, 'rev-parse', '--path-format=absolute', '--git-common-dir')) }
  }
  const run = () => runUpdates(state, { target, tools: __dirname, command, platform: 'win32', running })
  beforeEach(async () => {
    folder = await realpath(await mkdtemp(join(tmpdir(), 'queue-tea-pulled-')))
    repo = join(folder, 'repo'); state = join(folder, 'state'); target = join(state, 'staged'); running = join(folder, 'running-provenance.json')
    await writeFile(join(folder, 'gitconfig'), '')
    await mkdir(join(repo, 'app/tools'), { recursive: true }); await mkdir(state)
    await git(repo, 'init', '-b', 'main'); await git(repo, 'config', 'user.name', 'Test'); await git(repo, 'config', 'user.email', 'test@example.invalid'); await git(repo, 'config', 'commit.gpgsign', 'false')
    await writeFile(join(repo, '.gitignore'), 'node_modules/\n')
    await writeFile(join(repo, 'app/package-lock.json'), JSON.stringify({ packages: { '': {}, 'node_modules/electron': { version: '1.0.0' } } }))
    await copyFile(join(__dirname, 'release_guard.mjs'), join(repo, 'app/tools/release_guard.mjs'))
    first = await commit('running source')
    await writeFile(running, JSON.stringify({ commit: first }))
    await mkdir(join(repo, 'app/node_modules/electron'), { recursive: true })
    await writeFile(join(repo, 'app/node_modules/electron/package.json'), '{"version":"1.0.0"}')
    await writeFile(join(repo, 'app/node_modules/electron/path.txt'), 'electron.exe')
    commands = []; corrupt = false
  })
  afterEach(async () => { await rm(folder, { recursive: true, force: true }) })

  it('keeps the installed app untouched if the test gate fails', async () => {
    await commit('new release', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await runUpdates(state, { target, platform: 'win32', running, command: async (argv, cwd, env) => {
      await command(argv, cwd, env)
      if (argv[1] === 'test') throw new Error('test failure')
    } })
    expect(commands).toEqual(['npm run typecheck', 'npm test'])
    expect((await readUpdate(state))?.phase).toBe('failed')
    expect(await readdir(state)).not.toContain('staged')
  })

  it('runs the release checks and leaves the installer and its source ready to install', async () => {
    const next = await commit('pulled source', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await run()
    expect(commands).toEqual(['npm run typecheck', 'npm test', 'npm run package:win'])
    expect(await readUpdate(state)).toMatchObject({ phase: 'staged', commit: next })
    expect(JSON.parse(await readFile(join(target, 'provenance.json'), 'utf8')).commit).toBe(next)
    expect(JSON.parse(await readFile(join(target, 'version.json'), 'utf8'))).toEqual({ version: '1.6.0' })
    expect(await readFile(join(target, 'Queue-tea Setup.exe'), 'utf8')).toBe('installer')
  })

  it('refuses a package whose source is not the one asked for, and stages nothing', async () => {
    await commit('pulled source', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    corrupt = true; await run()
    expect((await readUpdate(state))?.phase).toBe('failed')
    expect(await readdir(state)).not.toContain('staged')
  })

  it('refuses missing installed provenance before building', async () => {
    await commit('new release', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await rm(running)
    await run()
    expect((await readUpdate(state))?.phase).toBe('failed')
    expect(commands).toEqual([])
  })

  it('refuses a running build that main does not contain, before building', async () => {
    await commit('pulled source', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await writeFile(running, JSON.stringify({ commit: 'a'.repeat(40) }))
    await run()
    expect((await readUpdate(state))?.phase).toBe('failed'); expect(commands).toEqual([])
  })
})
