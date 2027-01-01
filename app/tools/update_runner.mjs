// Only an acknowledged, owner-started push may queue a production update.
// Export that object, never the invoking worktree's working files.
import { execFile, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { appendFile, copyFile, lstat, mkdir, mkdtemp, readFile, readdir, readlink, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { releaseProblem } from './release_guard.mjs'

const exec = promisify(execFile)
const OID = /^[a-f0-9]{40,64}$/
const STALLED_MS = 15_000
const ACTIVE = ['queued', 'checking', 'building', 'verifying', 'installing']
const isWindows = process.platform === 'win32'
const FAILURE = `The update could not finish. Check ${isWindows ? '%LOCALAPPDATA%\\Queue-tea\\Logs\\refresh.log' : '~/Library/Logs/Queue-tea/refresh.log'}, fix the build or local dependencies, then retry.`
const tools = typeof __dirname === 'string' ? __dirname : dirname(fileURLToPath(import.meta.url))
export const updateFolder = (home = homedir()) => join(home, isWindows ? 'AppData/Local/Queue-tea/Logs' : 'Library/Logs/Queue-tea')
// The installer a ready Windows build waits as, inside the staged folder.
export const STAGED_SETUP = 'Queue-tea Setup.exe'
const readyPackages = repo => `Its packages aren't installed yet. In ${join(repo, 'app')} run "npm ci", then "node node_modules/electron/install.js". Then press Retry update.`
// The lockfile without the app's own version, which every push sets anew while
// the packages stay as they were.
const packagesOf = text => {
  const { version: _, ...lock } = JSON.parse(text)
  const { version: __, ...own } = lock.packages?.[''] ?? {}
  return JSON.stringify({ ...lock, packages: { ...lock.packages, '': own } })
}
const readJson = async path => {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch (err) { if (err.code === 'ENOENT') return null; throw err }
}
const save = async (path, value) => {
  const temporary = `${path}.${randomUUID()}.tmp`
  await writeFile(temporary, JSON.stringify(value))
  await rename(temporary, path)
}
const git = async (repo, ...args) => (await exec('git', args, { cwd: repo, maxBuffer: 8 * 1024 * 1024 })).stdout.trim()
const integrationOf = async repo => {
  try { return await git(repo, 'config', '--get', 'queue-tea.integrationBranch') || 'main' } catch (err) { if (err.code !== 1) throw err; return 'main' }
}
const isQueueTea = async (repo, commit) => {
  const pkg = JSON.parse(await git(repo, 'show', `${commit}:app/package.json`))
  return pkg.name === 'queue-tea-app' && pkg.productName === 'Queue-tea' ? pkg : null
}
// The source checkout's integration branch when it descends from the running
// build: a main pulled or merged here, which no push announced.
export const availableUpdate = async (repository, running) => {
  const repo = (await git(repository, 'worktree', 'list', '--porcelain')).split('\n').find(line => line.startsWith('worktree '))?.slice(9)
  if (!repo || !OID.test(running ?? '')) return null
  const branch = await integrationOf(repo)
  const commit = await git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`).catch(() => '')
  if (!OID.test(commit) || commit === running) return null
  try { await git(repo, 'merge-base', '--is-ancestor', running, commit) } catch { return null } // rewritten history, or a build main never had
  const pkg = await isQueueTea(repo, commit).catch(() => null) // no app/package.json at that commit
  return pkg ? { repo, remote: 'local', branch, commit, version: String(pkg.version) } : null
}
export const publishedSource = async request => {
  if (!request || !OID.test(request.commit ?? '') || typeof request.repo !== 'string' || typeof request.remote !== 'string') throw new Error('No acknowledged push is available.')
  const integration = await integrationOf(request.repo)
  if (request.branch !== integration) return null
  await git(request.repo, 'check-ref-format', `refs/heads/${integration}`)
  await git(request.repo, 'merge-base', '--is-ancestor', request.commit, `refs/heads/${integration}`)
  if (!await isQueueTea(request.repo, request.commit)) return null
  return { version: 1, commit: request.commit, branch: integration, integration, dirty: false, builtAt: new Date().toISOString(),
    repository: await realpath(await git(request.repo, 'rev-parse', '--path-format=absolute', '--git-common-dir')),
    published: { remote: request.remote, commit: request.commit } }
}
export const readUpdate = async (folder = updateFolder()) => {
  const state = await readJson(join(folder, 'state.json'))
  if (state && (!['idle', ...ACTIVE, 'staged', 'installed', 'failed'].includes(state.phase) || !OID.test(state.commit ?? '') || typeof state.repository !== 'string' || (state.detail !== null && typeof state.detail !== 'string'))) throw new Error('The saved update state is damaged.')
  if (state && ACTIVE.includes(state.phase) && Date.now() - (state.updatedAt || 0) > STALLED_MS) {
    const pid = Number(await readFile(join(folder, 'refresh.lock/pid'), 'utf8').catch(err => { if (err.code === 'ENOENT') return ''; throw err }))
    try { if (!pid) throw Object.assign(new Error('No worker'), { code: 'ESRCH' }); process.kill(pid, 0) }
    catch (err) { if (err.code !== 'ESRCH') throw err; return { ...state, phase: 'failed', detail: FAILURE } }
  }
  return state
}

// Persist before launching so a crash leaves a useful Retry. The worker
// outlives the app; successful publication is never reported as a failed push.
export const queuePublished = async (request, options = {}) => {
  if (options.repository && await realpath(await git(request.repo, 'rev-parse', '--path-format=absolute', '--git-common-dir')) !== await realpath(options.repository)) return false
  const source = await publishedSource(request)
  if (!source) return false
  const folder = options.folder || updateFolder()
  await mkdir(folder, { recursive: true })
  const previous = await readUpdate(folder)
  if (!options.retry && previous?.commit === request.commit && previous?.repository === source.repository && previous.phase !== 'failed') return true
  await save(join(folder, 'request.json'), { ...request, repository: source.repository })
  await save(join(folder, 'state.json'), { phase: 'queued', commit: request.commit, repository: source.repository, detail: null, updatedAt: Date.now() })
  const child = spawn(options.executable || process.execPath, [join(options.tools || tools, 'update_runner.mjs'), 'run', folder], {
    detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
  try { await new Promise((yes, no) => { child.once('spawn', yes); child.once('error', no) }) }
  catch (err) {
    await save(join(folder, 'state.json'), { phase: 'failed', commit: request.commit, repository: source.repository, detail: FAILURE })
    throw err
  }
  child.unref()
  return true
}

export const runUpdates = async (folder = updateFolder(), options = {}) => {
  const lock = join(folder, 'refresh.lock')
  await mkdir(folder, { recursive: true })
  try { await mkdir(lock) } catch (err) {
    if (err.code !== 'EEXIST') throw err
    const pid = Number(await readFile(join(lock, 'pid'), 'utf8').catch(() => ''))
    if (!pid) {
      if (Date.now() - (await lstat(lock)).mtimeMs < STALLED_MS) return
    } else {
      try { process.kill(pid, 0); return } catch (probe) { if (probe.code !== 'ESRCH') throw probe }
    }
    await rm(lock, { recursive: true }); await mkdir(lock)
  }
  await writeFile(join(lock, 'pid'), String(process.pid))
  let handled = null
  // On Windows the app can't be swapped while it runs, so a build waits in the
  // staged folder as an installer, and a restart runs it. The running app's own
  // provenance is what the new build must descend from.
  const windows = (options.platform || process.platform) === 'win32'
  const target = options.target || (windows ? join(folder, 'staged') : '/Applications/Queue-tea.app')
  // Terminal pushes run under Node, while the packaged worker runs under Electron.
  const installRoot = process.versions.electron ? dirname(process.execPath)
    : join(process.env.LOCALAPPDATA || join(homedir(), 'AppData/Local'), 'Programs/queue-tea-app')
  const installedProvenance = windows ? options.running || join(installRoot, 'resources/provenance.json')
    : join(target, 'Contents/Resources/provenance.json')
  const command = options.command || (async (argv, cwd, env) => {
    await appendFile(join(folder, 'refresh.log'), `\n$ ${argv.join(' ')}\n`)
    await new Promise((yes, no) => {
      // npm is npm.cmd on Windows, which only a shell runs.
      const [program, ...args] = isWindows
        ? [join(process.env.SystemRoot || 'C:\\Windows', 'System32/cmd.exe'), '/d', '/c', 'npm.cmd', ...argv.slice(1)]
        : argv
      const child = spawn(program, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      let writes = Promise.resolve()
      const output = chunk => { writes = writes.then(() => appendFile(join(folder, 'refresh.log'), chunk)) }
      child.stdout.on('data', output); child.stderr.on('data', output)
      child.once('error', no)
      child.once('close', code => { writes.then(() => code === 0 ? yes() : no(new Error(`${argv[0]} exited ${code}`)), no) })
    })
  })
  try {
    while (true) {
      const request = await readJson(join(folder, 'request.json'))
      if (!request || JSON.stringify(request) === handled) break
      handled = JSON.stringify(request)
      let snapshot
      const progress = phase => save(join(folder, 'state.json'), { phase, commit: request.commit, repository: request.repository, detail: null, updatedAt: Date.now() })
      try {
        await progress('checking')
        const source = await publishedSource(request)
        if (!source || source.repository !== request.repository) throw new Error('The release source changed.')
        const installed = await readJson(installedProvenance)
        if (windows && !OID.test(installed?.commit ?? '')) throw new Error('Cannot verify the installed Windows application history.')
        const problem = releaseProblem(source, installed, () => true)
        if (problem) throw new Error(problem)
        if (installed) await git(request.repo, 'merge-base', '--is-ancestor', installed.commit, source.commit)
        snapshot = await mkdtemp(join(tmpdir(), 'queue-tea-release-'))
        const archive = join(snapshot, 'source.tar')
        await git(request.repo, 'archive', '--format=tar', '-o', archive, source.commit)
        await exec(isWindows ? join(process.env.SystemRoot || 'C:\\Windows', 'System32/tar.exe') : '/usr/bin/tar', ['-xf', archive, '-C', snapshot])
        const tracked = (await git(request.repo, 'ls-tree', '-r', '--name-only', '-z', source.commit)).split('\0').filter(Boolean)
        const sourceDigest = async () => {
          const hash = createHash('sha256')
          for (const path of tracked) {
            const file = join(snapshot, path); const stat = await lstat(file)
            hash.update(path).update(String(stat.mode)).update(stat.isSymbolicLink() ? await readlink(file) : await readFile(file))
          }
          return hash.digest('hex')
        }
        const before = await sourceDigest()
        const app = join(snapshot, 'app')
        // Missing dependencies fail visibly; updates never run npm ci.
        const lockText = await readFile(join(app, 'package-lock.json'), 'utf8')
        const wanted = packagesOf(lockText)
        const worktrees = (await git(request.repo, 'worktree', 'list', '--porcelain')).split('\n').filter(line => line.startsWith('worktree ')).map(line => line.slice(9))
        // A matching lockfile can sit over an older install, as after a merge with no npm ci.
        const locked = Object.entries(JSON.parse(lockText).packages ?? {}).filter(([path, p]) => path.startsWith('node_modules/') && !p.optional && !p.devOptional)
        const isInstalled = async modules => {
          for (const [path, p] of locked) {
            if (JSON.parse(await readFile(join(modules, path.slice('node_modules/'.length), 'package.json'), 'utf8')).version !== p.version) return false
          }
          return true
        }
        let dependencies = null
        for (const tree of worktrees) {
          try {
            if (packagesOf(await readFile(join(tree, 'app/package-lock.json'), 'utf8')) === wanted) {
              const modules = await realpath(join(tree, 'app/node_modules'))
              // npm ci can leave Electron's binary out; its install script writes path.txt once it is there.
              await readFile(join(modules, 'electron/path.txt'))
              if (await isInstalled(modules)) { dependencies = modules; break }
            }
          } catch (err) { if (err.code !== 'ENOENT' && !(err instanceof SyntaxError)) throw err } // a lockfile amid a merge is no match
        }
        if (!dependencies) throw Object.assign(new Error('Matching local build dependencies are missing. Install them in the integration checkout, then retry.'), { detail: readyPackages(request.repo) })
        // A junction needs no Developer Mode on Windows; other systems ignore the type.
        await symlink(dependencies, join(app, 'node_modules'), 'junction')
        const context = join(snapshot, 'release-context.json')
        await save(context, source)
        const env = { ...process.env, QUEUE_TEA_RELEASE_CONTEXT: context, QUEUE_TEA_RELEASE_REPOSITORY: request.repo, QUEUE_TEA_RELEASE_COMMIT: source.commit,
          QUEUE_TEA_APPLICATIONS: dirname(target), QUEUE_TEA_BUILD_FLAVOR: '', QUEUE_TEA_GIT_TESTS: '0',
          PATH: isWindows ? process.env.PATH : `${process.env.PATH || '/usr/bin:/bin'}:/opt/homebrew/bin:/usr/local/bin:${join(homedir(), '.local/bin')}` }
        delete env.ELECTRON_RUN_AS_NODE
        await progress('building')
        await command(['npm', 'run', 'typecheck'], app, env)
        await command(['npm', 'test'], app, env)
        await command(['npm', 'run', windows ? 'package:win' : 'package'], app, env)
        await progress('verifying')
        if (before !== await sourceDigest()) throw new Error('Build commands changed the published source. The installed app was kept.')
        if (windows) {
          const built = join(app, 'dist/win-unpacked')
          const provenance = await readJson(join(built, 'resources/provenance.json'))
          if (JSON.stringify(provenance) !== JSON.stringify(source)) throw new Error('The packaged source does not match the acknowledged push.')
          const installers = (await readdir(join(app, 'dist'))).filter(name => /^Queue-tea Setup .+\.exe$/.test(name))
          if (installers.length !== 1) throw new Error('Expected one Windows installer.')
          if (JSON.stringify(await readJson(join(folder, 'request.json'))) !== handled) continue
          await progress('installing')
          // Staged whole beside the old one, then renamed in, so a restart never finds half a build.
          const staging = `${target}.new`
          await rm(staging, { recursive: true, force: true }); await mkdir(staging, { recursive: true })
          await copyFile(join(app, 'dist', installers[0]), join(staging, STAGED_SETUP))
          await save(join(staging, 'provenance.json'), provenance)
          await save(join(staging, 'version.json'), { version: String((await isQueueTea(request.repo, source.commit)).version) })
          const backup = target + '.previous'
          if (await readJson(join(target, 'provenance.json'))) {
            await rm(backup, { recursive: true, force: true })
            await rename(target, backup)
          } else await rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) // a spent installer an earlier update couldn't clear
          try { await rename(staging, target) } catch (error) {
            if (await readJson(join(backup, 'provenance.json'))) await rename(backup, target)
            throw error
          }
          if (JSON.stringify(await readJson(join(target, 'provenance.json'))) !== JSON.stringify(source)) throw new Error('The staged source could not be verified.')
          await progress('staged')
          continue
        }
        const outputs = (await readdir(join(app, 'dist'))).filter(name => /^mac(?:-|$)/.test(name))
        if (outputs.length !== 1) throw new Error('Expected one packaged application.')
        const built = join(app, 'dist', outputs[0], 'Queue-tea.app')
        const provenance = await readJson(join(built, 'Contents/Resources/provenance.json'))
        if (JSON.stringify(provenance) !== JSON.stringify(source)) throw new Error('The packaged source does not match the acknowledged push.')
        await command(['/usr/bin/codesign', '--verify', '--deep', '--strict', built], app, env)
        if (JSON.stringify(await readJson(join(folder, 'request.json'))) !== handled) continue
        await progress('installing')
        await command(['/bin/sh', join(options.tools || tools, 'install_app.sh')], app, env)
        const installedAfter = await readJson(join(target, 'Contents/Resources/provenance.json'))
        if (JSON.stringify(installedAfter) !== JSON.stringify(source)) throw new Error('The installed source could not be verified.')
        await progress('installed')
      } catch (err) {
        await appendFile(join(folder, 'refresh.log'), `${err.stack || err}\n`)
        await save(join(folder, 'state.json'), { phase: 'failed', commit: request.commit, repository: request.repository,
          detail: err.detail ?? FAILURE })
      } finally {
        if (snapshot) await rm(snapshot, { recursive: true, force: true })
      }
    }
  } finally { await rm(lock, { recursive: true, force: true }) }
  // Close the handoff race with a worker launched while this one was releasing
  // the lock. The request is durable even if its short-lived worker returned.
  if (JSON.stringify(await readJson(join(folder, 'request.json'))) !== handled) await runUpdates(folder, options)
}

if (typeof __filename !== 'string' && process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const run = async () => {
    if (process.argv[2] !== 'run') throw new Error('Updates must follow a confirmed push. Use Queue-tea Push or node tools/push.mjs.')
    await runUpdates(process.argv[3])
  }
  run().catch(err => { process.stderr.write(`Queue-tea update failed: ${err.stack || err}\n`); process.exitCode = 1 })
}
