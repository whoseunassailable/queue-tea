export const STAGED_SETUP: string
import type { UpdateState } from '../shared/update'
import type { Provenance } from './release_guard.mjs'
export type PublishedRequest = { repo: string; remote: string; branch: string; commit: string; repository?: string }
export function availableUpdate(repository: string, running: string | null): Promise<(PublishedRequest & { version: string }) | null>
export function publishedSource(request: PublishedRequest): Promise<Provenance | null>
export function updateFolder(home?: string): string
export function readUpdate(folder?: string): Promise<(UpdateState & { repository: string }) | null>
export function queuePublished(request: PublishedRequest, options?: { repository?: string; folder?: string; tools?: string; executable?: string; retry?: boolean }): Promise<boolean>
export function runUpdates(folder?: string, options?: { target?: string; platform?: NodeJS.Platform; running?: string; tools?: string; command?: (argv: string[], cwd: string, env: NodeJS.ProcessEnv) => Promise<void> }): Promise<void>
