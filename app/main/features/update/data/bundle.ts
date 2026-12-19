import type { Rectangle } from 'electron'

// What the window was showing before an update restart, or null when no window
// was open, so the new copy opens as you left it.
export type Restored = { hash: string; bounds: Rectangle; isInFront: boolean } | null

const PLIST_VERSION = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/

export const versionOfPlist = (plist: string): string | null => PLIST_VERSION.exec(plist)?.[1] ?? null

export const commitOfProvenance = (text: string): string | null => {
  const value: unknown = JSON.parse(text)
  if (value === null || typeof value !== 'object') return null
  const { commit } = value as Record<string, unknown>
  return typeof commit === 'string' && /^[a-f0-9]{40,64}$/.test(commit) ? commit : null
}

// Waits for this app to end, then opens the bundle again. -g keeps it behind
// whatever you're using. Backgrounded, so the run returns at once.
export const relaunchArgv = (pid: number, bundle: string, isInFront: boolean): string[] => [
  '/bin/sh',
  '-c',
  `(while kill -0 "$1" 2>/dev/null; do sleep 0.2; done; open ${isInFront ? '' : '-g '}"$2") >/dev/null 2>&1 &`,
  'sh',
  String(pid),
  bundle,
]

// On Windows a ready build waits as an installer beside version.json.
export const versionOfStaged = (text: string): string | null => {
  const value: unknown = JSON.parse(text)
  if (value === null || typeof value !== 'object') return null
  const { version } = value as Record<string, unknown>
  return typeof version === 'string' ? version : null
}

// Waits for this app to end, then runs the waiting installer silently. It
// installs over the closed app, and --force-run opens the new one after.
export const windowsRelaunchArgv = (pid: number, setup: string): string[] => [
  'powershell.exe',
  '-NoProfile',
  '-NonInteractive',
  '-WindowStyle',
  'Hidden',
  '-Command',
  `Wait-Process -Id ${pid} -ErrorAction SilentlyContinue; Start-Process -FilePath '${setup.replace(/'/g, "''")}' -ArgumentList '/S','--force-run'`,
]

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

// The file is ours, but it's still read from disk: anything off is ignored and
// the app opens as it always does.
export const restoredOf = (text: string): Restored | undefined => {
  const value: unknown = JSON.parse(text)
  if (value === null) return null
  if (typeof value !== 'object') return undefined
  const { hash, bounds, isInFront } = value as Record<string, unknown>
  const box = (bounds ?? {}) as Record<string, unknown>
  if (typeof hash !== 'string' || typeof isInFront !== 'boolean' || ![box.x, box.y, box.width, box.height].every(isNumber)) return undefined

  return { hash, bounds: { x: box.x as number, y: box.y as number, width: box.width as number, height: box.height as number }, isInFront }
}
