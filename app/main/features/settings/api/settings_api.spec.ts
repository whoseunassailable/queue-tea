import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createLogger } from '../../../core/logger'
import { nodeHost } from '../../../core/node_host'
import { DEFAULT_SETTINGS, readSettings, saveSettings } from './settings_api'
import type { SettingsDeps } from './settings_api'

let dir: string
let deps: SettingsDeps

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'queue-tea-settings-'))
  const log = createLogger('prod', () => {})
  deps = { host: nodeHost(log, async () => ({ exitCode: 0, stdout: '', stderr: '' })), file: join(dir, 'settings.json'), log }
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('settings', () => {
  it('starts from the defaults', async () => {
    expect(await readSettings(deps)).toEqual({ ok: true, data: DEFAULT_SETTINGS })
  })

  it('keeps a chosen sky across reads', async () => {
    await saveSettings(deps, { sky: 'night' })

    expect(await readSettings(deps)).toMatchObject({ data: { sky: 'night' } })
  })

  it('a change keeps what was saved before', async () => {
    await saveSettings(deps, { sky: 'day' })
    await saveSettings(deps, { isCalm: true })

    expect(await readSettings(deps)).toMatchObject({ data: { sky: 'day', isCalm: true } })
  })

  it('keeps both of two changes that come at once', async () => {
    await Promise.all([saveSettings(deps, { lastProject: 'a-000001' }), saveSettings(deps, { workspaces: { 'a-000001': { mode: 'developer', isDockOpen: true } } })])

    expect(await readSettings(deps)).toMatchObject({ data: { lastProject: 'a-000001', workspaces: { 'a-000001': { mode: 'developer', isDockOpen: true } } } })
  })

  it('refuses a value it cannot use and saves nothing', async () => {
    const saved = await saveSettings(deps, { sky: 'purple' })

    expect(saved).toEqual({ ok: false, error: { message: "That setting isn't one Queue-tea can use. Pick another." } })
    expect(await deps.host.exists(deps.file)).toBe(false)
  })

  it('keeps the Plan tab\'s saved views and WIP limits', async () => {
    const view = { id: 'v1', name: 'Urgent', filters: { statuses: [], priorities: ['urgent'], difficulties: [], realms: [], tags: [] }, search: '', lanes: 'saga' }
    await saveSettings(deps, { planViews: [view], wipLimits: { 'a-000001': 2 } })

    expect(await readSettings(deps)).toMatchObject({ data: { planViews: [view], wipLimits: { 'a-000001': 2 } } })
  })

  it('refuses Plan settings that do not read, keeping what was saved', async () => {
    await saveSettings(deps, { wipLimits: { 'a-000001': 2 } })

    expect(await saveSettings(deps, { wipLimits: { 'a-000001': 0 }, planViews: 'all' })).toMatchObject({ ok: false })
    expect(await readSettings(deps)).toMatchObject({ data: { wipLimits: { 'a-000001': 2 } } })
  })

  it('keeps which account each realm belongs to', async () => {
    const saved = await saveSettings(deps, { realmAccounts: { 'a-000001': 'first-account' } })

    expect(saved).toMatchObject({ ok: true, data: { realmAccounts: { 'a-000001': 'first-account' } } })
  })

  it.each([
    ['a login that is not one', { 'a-000001': 'not a login' }],
    ['a list', ['first-account']],
    ['nothing', null],
  ])('refuses %s for a realm\'s account, keeping what was saved', async (_, realmAccounts) => {
    await saveSettings(deps, { realmAccounts: { 'a-000001': 'first-account' } })

    await saveSettings(deps, { realmAccounts })

    expect(await readSettings(deps)).toMatchObject({ ok: true, data: { realmAccounts: { 'a-000001': 'first-account' } } })
  })

  it('keeps what Home remembers for each realm', async () => {
    const homeNav = { 'a-000001': { open: 'q-1', folded: ['sealed' as const] } }

    await saveSettings(deps, { homeNav })

    expect(await readSettings(deps)).toMatchObject({ ok: true, data: { homeNav } })
  })

  it('drops a realm\'s Home it cannot read and keeps the others', async () => {
    await writeFile(deps.file, JSON.stringify({ homeNav: { 'a-000001': { open: null, folded: ['active', 'active'] }, 'b-000002': { open: 7, folded: [] }, 'c-000003': { open: null, folded: ['nowhere'] } } }))

    expect(await readSettings(deps)).toMatchObject({ ok: true, data: { homeNav: { 'a-000001': { open: null, folded: ['active'] } } } })
  })

  it('reads a settings file from before Home remembered anything', async () => {
    await writeFile(deps.file, JSON.stringify({ sky: 'night', isCalm: true }))

    expect(await readSettings(deps)).toMatchObject({ ok: true, data: { sky: 'night', homeNav: {} } })
  })

  it('a broken settings file falls back to the defaults', async () => {
    await writeFile(deps.file, '{oops')

    expect(await readSettings(deps)).toEqual({ ok: true, data: DEFAULT_SETTINGS })
  })

  it('keeps the recipe detail a quest pane was last left at', async () => {
    await saveSettings(deps, { recipeDetail: 'technical' })

    expect(await readSettings(deps)).toMatchObject({ data: { recipeDetail: 'technical' } })
  })

  it('reads a settings file from before the recipe detail as compact, and refuses a depth it doesn\'t know', async () => {
    await writeFile(deps.file, JSON.stringify({ sky: 'day' }))
    expect(await readSettings(deps)).toMatchObject({ data: { sky: 'day', recipeDetail: 'compact' } })

    expect(await saveSettings(deps, { recipeDetail: 'everything' })).toMatchObject({ ok: false })
  })

  it('keeps how each realm’s workspace was left, and leaves out one that doesn\'t read', async () => {
    const left = { mode: 'developer', isDockOpen: true }
    await saveSettings(deps, { workspaces: { 'a-000001': left }, workspaceMode: 'companion', dockHeight: 240.6, isAutoSaving: false })
    expect(await readSettings(deps)).toMatchObject({ data: { workspaces: { 'a-000001': left }, workspaceMode: 'companion', dockHeight: 241, isAutoSaving: false } })

    await writeFile(deps.file, JSON.stringify({ workspaces: { 'a-000001': { ...left, more: 1 }, 'b-000002': { mode: 'party', isDockOpen: true }, 'c-000003': { mode: 'mission' }, 'd-000004': null } }))
    const read = await readSettings(deps)
    expect(read.ok && read.data.workspaces).toEqual({ 'a-000001': left })
  })

  it('refuses a workspace setting it doesn\'t know, or a terminal no screen could hold', async () => {
    for (const bad of [{ workspaceMode: 'party' }, { dockHeight: 20 }, { dockHeight: 90_000 }, { dockHeight: Number.NaN }, { isAutoSaving: 'yes' }, { workspaces: [] }]) expect(await saveSettings(deps, bad)).toMatchObject({ ok: false })
    await writeFile(deps.file, JSON.stringify({ sky: 'day', dockHeight: 5, isAutoSaving: 1 }))
    const read = await readSettings(deps)
    expect(read.ok && [read.data.sky, read.data.dockHeight, read.data.isAutoSaving]).toEqual(['day', undefined, undefined])
  })

  it('a field with a bad value falls back and the rest are kept', async () => {
    await writeFile(deps.file, JSON.stringify({ sky: 'purple', isCalm: true }))

    expect(await readSettings(deps)).toMatchObject({ data: { sky: 'auto', isCalm: true } })
  })
})
