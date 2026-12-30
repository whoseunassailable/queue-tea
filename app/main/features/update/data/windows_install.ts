import { spawn } from 'node:child_process'
import { rm } from 'node:fs/promises'

// How the waiting installer is started: itself, silently, by the app that is
// about to close. --updated makes it wait for this app to end by itself, and
// --force-run opens the new copy after.
export const windowsInstallArgv = (setup: string): string[] => [setup, '--updated', '/S', '--force-run']

// Starts a program that goes on after this app has ended. It has no console, so
// it can't be PowerShell: started this way, that ends at once without running
// anything. A program that can't start rejects, and the app stays open.
export const startApart = async (argv: string[]): Promise<void> => {
  const [program, ...args] = argv
  const child = spawn(program!, args, { detached: true, stdio: 'ignore' })
  await new Promise<void>((yes, no) => { child.once('spawn', yes); child.once('error', no) })
  child.unref()
}

// The installer opens the new app a moment before it ends, and Windows won't
// delete a program that is still running. So this waits and tries again, for up
// to about half a minute.
export const clearStaged = (folder: string): Promise<void> => 
  rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
