import type { Host } from '../../../../../hooks/core/host/host'
import { WORKSPACE_MODES } from '../../../../shared/engine_api'
import type { ChronicleScope, HomeGroup, HomeNav, RecipeDetail, Reply, Settings, SkyChoice, TerminalChoice, WorkspaceMode, WorkspaceView } from '../../../../shared/engine_api'
import type { Logger } from '../../../core/logger'
import { MESSAGES } from '../../../core/messages'
import { reply } from '../../../core/reply'
import { savedViewsOf, wipLimitsOf } from '../../../../shared/plan'
import { isGithubLogin } from '../../github/domain/accounts'

export type SettingsDeps = { host: Host; file: string; log: Logger }

export const DEFAULT_SETTINGS: Settings = { sky: 'auto', isCalm: false, lastProject: null, folds: {}, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {}, homeNav: {}, recipeDetail: 'compact' }

const SKIES: readonly SkyChoice[] = ['auto', 'morning', 'day', 'evening', 'night']
const TERMINALS: readonly TerminalChoice[] = ['inside', 'terminal', 'iterm', 'vscode']
const HOME_GROUPS: readonly HomeGroup[] = ['active', 'ready', 'sealed']
const RECIPE_DETAILS: readonly RecipeDetail[] = ['compact', 'detailed', 'technical']

const isSky = (value: unknown): value is SkyChoice => SKIES.includes(value as SkyChoice)
const isTerminal = (value: unknown): value is TerminalChoice => TERMINALS.includes(value as TerminalChoice)
const isScope = (value: unknown): value is ChronicleScope => value === 'realm' || value === 'all'
const isRecipeDetail = (value: unknown): value is RecipeDetail => RECIPE_DETAILS.includes(value as RecipeDetail)
const isLastProject = (value: unknown): value is string | null => value === null || typeof value === 'string'
const isFolds = (value: unknown): value is Settings['folds'] =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every(ids => Array.isArray(ids) && ids.every(id => typeof id === 'string'))

const isRealmAccounts = (value: unknown): value is Settings['realmAccounts'] =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(isGithubLogin)

const isMap = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isHomeNav = (value: unknown): value is HomeNav =>
  isMap(value) &&
  (value.open === null || typeof value.open === 'string') &&
  Array.isArray(value.folded) &&
  value.folded.every(group => HOME_GROUPS.includes(group as HomeGroup))

// Home's memory, realm by realm: a realm whose entry doesn't read is left out,
// and the others are kept.
const cleanHomeNav = (value: unknown): Settings['homeNav'] | undefined => {
  if (!isMap(value)) return undefined

  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, HomeNav] => isHomeNav(entry[1])).map(([key, nav]) => [key, { open: nav.open, folded: [...new Set(nav.folded)] }]))
}

const homeNavOf = (value: unknown): Pick<Settings, 'homeNav'> => {
  const homeNav = cleanHomeNav(value)

  return homeNav === undefined ? {} : { homeNav }
}

const isWorkspaceView = (value: unknown): value is WorkspaceView => isMap(value) && WORKSPACE_MODES.includes(value.mode as WorkspaceMode) && typeof value.isDockOpen === 'boolean'
const DOCK_HEIGHTS = { least: 100, most: 4_000 } as const

// How each realm's workspace was left; an entry that doesn't read is left out.
const workspaceSettings = (v: Record<string, unknown>): Partial<Settings> => ({
  ...(isMap(v.workspaces) ? { workspaces: Object.fromEntries(Object.entries(v.workspaces).filter((entry): entry is [string, WorkspaceView] => isWorkspaceView(entry[1])).map(([key, { mode, isDockOpen }]) => [key, { mode, isDockOpen }])) } : {}),
  ...(WORKSPACE_MODES.includes(v.workspaceMode as WorkspaceMode) ? { workspaceMode: v.workspaceMode as WorkspaceMode } : {}),
  ...(typeof v.dockHeight === 'number' && v.dockHeight >= DOCK_HEIGHTS.least && v.dockHeight <= DOCK_HEIGHTS.most ? { dockHeight: Math.round(v.dockHeight) } : {}),
  ...(typeof v.isAutoSaving === 'boolean' ? { isAutoSaving: v.isAutoSaving } : {}),
})

// What can be kept from a value read or sent: anything else stays out.
export const cleanSettings = (value: unknown): Partial<Settings> => {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>

  return {
    ...(isSky(v.sky) ? { sky: v.sky } : {}),
    ...(typeof v.isCalm === 'boolean' ? { isCalm: v.isCalm } : {}),
    ...(isLastProject(v.lastProject) ? { lastProject: v.lastProject } : {}),
    ...(isFolds(v.folds) ? { folds: v.folds } : {}),
    ...(isTerminal(v.terminal) ? { terminal: v.terminal } : {}),
    ...(isScope(v.chronicleScope) ? { chronicleScope: v.chronicleScope } : {}),
    ...(typeof v.letterKeys === 'boolean' ? { letterKeys: v.letterKeys } : {}),
    ...(isRealmAccounts(v.realmAccounts) ? { realmAccounts: v.realmAccounts } : {}),
    ...homeNavOf(v.homeNav),
    ...(isRecipeDetail(v.recipeDetail) ? { recipeDetail: v.recipeDetail } : {}),
    ...workspaceSettings(v),
    ...planSettings(v),
  }
}

// The Plan tab's saved views and WIP limits, when they read.
const planSettings = (v: Record<string, unknown>): Partial<Settings> => {
  const planViews = savedViewsOf(v.planViews)
  const wipLimits = wipLimitsOf(v.wipLimits)

  return { ...(planViews === null ? {} : { planViews }), ...(wipLimits === null ? {} : { wipLimits }) }
}

const load = async ({ host, file, log }: SettingsDeps): Promise<Settings> => {
  if (!(await host.exists(file))) return DEFAULT_SETTINGS
  try {
    return { ...DEFAULT_SETTINGS, ...cleanSettings(JSON.parse(await host.read(file))) }
  } catch (err) {
    log.error('the settings file does not read, so the defaults are in use', err)

    return DEFAULT_SETTINGS
  }
}

export const readSettings = (d: SettingsDeps): Promise<Reply<Settings>> => reply(d.log, MESSAGES.readSettings, () => load(d))

// One save after the other: two at once would both begin from the same file, and
// the second would write the first one's change away.
let saving: Promise<unknown> = Promise.resolve()

export const saveSettings = async (d: SettingsDeps, patch: unknown): Promise<Reply<Settings>> => {
  const clean = cleanSettings(patch)
  if (Object.keys(clean).length === 0) {
    d.log.warn('saveSettings was given nothing it could use')

    return { ok: false, error: { message: MESSAGES.badSetting } }
  }

  const mine = saving.then(() => reply(d.log, MESSAGES.saveSettings, async () => {
    const saved = { ...(await load(d)), ...clean }
    await d.host.write(d.file, JSON.stringify(saved, null, 2))

    return saved
  }))
  // A reply never throws: a failed save is an answer too.
  saving = mine

  return mine
}
