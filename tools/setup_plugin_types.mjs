// Offline fallback for worktrees where Claude Code has not generated its types.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const destination = join(root, '.claude-plugin', 'types')
const api = join(destination, 'claude-code', 'index.d.ts')
const config = join(destination, 'tsconfig.json')

function setup() {
  const version = execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim().split(/\s/)[0]
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Cannot identify the installed Claude Code version.')
  const folder = join(tmpdir(), 'claude', 'bundled-skills', version)
  const candidates = existsSync(folder)
    ? readdirSync(folder).map(name => join(folder, name, 'plugin-authoring', 'types', 'claude-code.d.ts'))
    : []
  const source = existsSync(api) ? api : process.argv[2] ?? candidates.find(existsSync)
  if (!source) throw new Error('Pass the path to the matching plugin-authoring claude-code.d.ts or another worktree’s generated claude-code/index.d.ts.')
  const text = readFileSync(source, 'utf8')
  if (text.split(/\r?\n/, 1)[0] !== '// Written by Claude Code ' + version + '.' ||
      !text.includes("declare module 'claude-code/testing'")) {
    throw new Error('Expected Claude Code ' + version + ' declarations including its testing kit. Existing files were preserved.')
  }
  // Use the compiler settings shipped in the declaration header. Only the
  // include paths change because the base config lives two levels below root.
  if (!existsSync(config)) {
    const example = text.match(/\/\/   \{\r?\n\/\/     "compilerOptions":[\s\S]*?\n\/\/   \}/)
    if (!example) throw new Error('No compiler configuration in the declaration header. Load the plugin in Claude Code.')
    const { compilerOptions } = JSON.parse(example[0].replace(/^\/\/ /gm, ''))
    if (!compilerOptions.strict || !compilerOptions.noEmit) throw new Error('Expected strict, no-emit compiler settings.')
    const include = ['./claude-code', '../../hooks', '../../types', '../../tests']
    mkdirSync(dirname(api), { recursive: true })
    if (!existsSync(api)) writeFileSync(api, text, { flag: 'wx' })
    writeFileSync(config, JSON.stringify({ compilerOptions, include }, null, 2) + '\n', { flag: 'wx' })
  } else if (!existsSync(api)) {
    mkdirSync(dirname(api), { recursive: true })
    writeFileSync(api, text, { flag: 'wx' })
  }
  process.stdout.write('Plugin types ready for Claude Code ' + version + '.\n')
}

try {
  setup()
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
