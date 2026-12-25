import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

// POSIX fixtures use the shell shipped alongside Git on Windows.
export const windows = process.platform === 'win32'
const gitRoot = windows ? resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../..') : ''
export const testShell = windows ? resolve(gitRoot, 'usr/bin/sh.exe') : '/bin/sh'
export const shellFile = (file: string) => windows ? file.replaceAll('\\', '/') : file
export const shellEnv = windows ? { ...process.env, PATH: resolve(gitRoot, 'usr/bin') } : process.env
