import { execFile } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { availableUpdate, readUpdate, runUpdates } from './update_runner.mjs'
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

  // Windows offers this main beside the push it updates from.
  describe('a newer main pulled into the source checkout', () => {
    const repository = () => git(repo, 'rev-parse', '--path-format=absolute', '--git-common-dir')

    it('is offered from the checkout when main descends from the running build', async () => {
      const next = await commit('pulled source', '1.6.0')
      const found = await availableUpdate(await repository(), first)

      expect(found).toEqual({ repo: expect.any(String), remote: 'local', branch: 'main', commit: next, version: '1.6.0' })
      expect(await realpath(found!.repo)).toBe(repo)
    })

    it('is not offered when main is the running build', async () => {
      expect(await availableUpdate(await repository(), first)).toBeNull()
    })

    it('is not offered when main was rewritten past the running build, or never had it', async () => {
      await git(repo, 'commit', '--amend', '-m', 'rewritten running source')
      await commit('pulled source', '1.6.0')

      expect(await availableUpdate(await repository(), first)).toBeNull()
      expect(await availableUpdate(await repository(), 'f'.repeat(40))).toBeNull()
    })

    it('is not offered to a running build with no commit id', async () => {
      await commit('pulled source', '1.6.0')

      expect(await availableUpdate(await repository(), null)).toBeNull()
    })

    it("is not offered when main's app is not Queue-tea, or is gone", async () => {
      await commit('another app', '9.9.9', 'something-else')
      expect(await availableUpdate(await repository(), first)).toBeNull()

      await git(repo, 'rm', '-q', 'app/package.json'); await git(repo, 'commit', '-m', 'no app')
      expect(await availableUpdate(await repository(), first)).toBeNull()
    })

    it('follows the branch git config names as the integration branch', async () => {
      await git(repo, 'checkout', '-q', '-b', 'trunk')
      const next = await commit('trunk source', '1.7.0')
      await git(repo, 'checkout', '-q', 'main')
      expect(await availableUpdate(await repository(), first)).toBeNull()

      await git(repo, 'config', 'queue-tea.integrationBranch', 'trunk')
      expect(await availableUpdate(await repository(), first)).toMatchObject({ remote: 'local', branch: 'trunk', commit: next, version: '1.7.0' })
    })
  })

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

  it('builds with the packages that are there when only the app’s own version is new', async () => {
    const lock = (version: string, electron = '1.0.0') => JSON.stringify({ name: 'queue-tea-app', version, packages: { '': { version }, 'node_modules/electron': { version: electron } } })
    await writeFile(join(repo, 'app/package-lock.json'), lock('1.6.0'))
    const next = await commit('a push that set the version', '1.6.0')
    await writeFile(join(repo, 'app/package-lock.json'), lock('1.5.2'))
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await run()
    expect(await readUpdate(state)).toMatchObject({ phase: 'staged', commit: next })
  })

  it('says what to run when the packages of a push are not installed', async () => {
    await writeFile(join(repo, 'app/package-lock.json'), JSON.stringify({ packages: { '': {}, 'node_modules/electron': { version: '1.0.0' }, 'node_modules/new-one': { version: '2.0.0' } } }))
    await commit('a push with a new package', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await run()
    const saved = await readUpdate(state)
    expect(saved?.phase).toBe('failed')
    expect(saved?.detail).toContain('npm ci')
    expect(saved?.detail).toContain(join(repo, 'app'))
    expect(commands).toEqual([])
  })

  it('takes the place of a spent installer that an earlier update left behind', async () => {
    const next = await commit('pulled source', '1.6.0')
    await writeFile(join(state, 'request.json'), JSON.stringify(await request()))
    await mkdir(target); await writeFile(join(target, 'Queue-tea Setup.exe'), 'spent')
    await run()
    expect(await readUpdate(state)).toMatchObject({ phase: 'staged', commit: next })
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
