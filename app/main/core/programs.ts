// Windows looks for a program in the folder it is started from before it looks
// in the PATH, so a git.exe lying in a downloaded project would run in place of
// Git. This switch turns that off for every program this app starts.
const ONLY_KNOWN = 'NoDefaultCurrentDirectoryInExePath'
let isOurs = false

export const onlyKnownPrograms = (platform: NodeJS.Platform): void => {
  isOurs = platform === 'win32' && process.env[ONLY_KNOWN] === undefined
  if (isOurs) process.env[ONLY_KNOWN] = '1'
}

// What a started program inherits: without the switch, which is this app's own.
// A terminal and a project's checks find their programs as they always did.
export const childEnv = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  isOurs ? Object.fromEntries(Object.entries(env).filter(([name]) => name.toLowerCase() !== ONLY_KNOWN.toLowerCase())) : { ...env }

// Settings a project may bring along in its own .git/config, or in a folder made
// to look like a repository, that would run a command when git only reads.
export const SAFE_GIT = ['-c', 'core.fsmonitor=false', '-c', 'safe.bareRepository=explicit'] as const
export const safely = (argv: readonly string[]): string[] => (argv[0] === 'git' ? ['git', ...SAFE_GIT, ...argv.slice(1)] : [...argv])
