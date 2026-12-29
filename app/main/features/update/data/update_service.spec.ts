import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { updateService } from './update_service'
import { availableUpdate, readUpdate, queuePublished } from '../../../../tools/update_runner.mjs'
import { createLogger } from '../../../core/logger'
import { UPDATE_TEXT } from '../../../core/messages'

vi.mock('../../../../tools/update_runner.mjs', () => ({ readUpdate: vi.fn(async () => null), queuePublished: vi.fn(async () => true), availableUpdate: vi.fn(async () => null), updateFolder: () => '/unused' }))
beforeEach(() => {
  vi.mocked(readUpdate).mockReset().mockResolvedValue(null)
  vi.mocked(availableUpdate).mockReset().mockResolvedValue(null)
  vi.mocked(queuePublished).mockClear()
})
let logged: string[] = []
const setup = (busy = false, enabled = true, over: Partial<Parameters<typeof updateService>[0]> = {}) => {
  const restart = vi.fn(async () => {})
  logged = []
  const service = updateService({ running: { version: '1.5.2', commit: 'a'.repeat(40) }, repository: '/repo/.git', enabled, offersPulledMain: false, tools: '/trusted/tools', isBusy: async () => busy,
    installed: async () => ({ version: '1.5.2', commit: 'b'.repeat(40) }), restart, log: createLogger('dev', line => void logged.push(line)), ...over })
  return { service, restart }
}
it('reports a Windows installer as staged until the new app is running', async () => {
  const { service } = setup()
  const staged = { repository: '/repo/.git', phase: 'staged' as const, commit: 'b'.repeat(40), detail: null }
  vi.mocked(readUpdate).mockResolvedValue(staged)
  expect(await service.read()).toMatchObject({ state: { phase: 'staged' }, canRestart: true })
  vi.mocked(readUpdate).mockResolvedValue({ ...staged, commit: 'a'.repeat(40) })
  expect((await service.read()).state.phase).toBe('installed')
  vi.mocked(readUpdate).mockResolvedValue({ ...staged, commit: 'c'.repeat(40) })
  expect((await service.read()).canRetry).toBe(true)
})
it('detects a changed source at the same version and restarts only when safe', async () => {
  const safe = setup(); expect((await safe.service.read()).canRestart).toBe(true)
  await safe.service.apply(); expect(safe.restart).toHaveBeenCalledOnce()
  const busy = setup(true); expect((await busy.service.read()).canRestart).toBe(false)
  await busy.service.apply(); expect(busy.restart).not.toHaveBeenCalled()
})
it('blocks restart during installation and offers retry after failure, beside the installed build', async () => {
  vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase: 'installing', commit: 'b'.repeat(40), detail: null })
  const { service } = setup(); expect(await service.read()).toMatchObject({ canRestart: false, canRetry: false })
  vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase: 'failed', commit: 'b'.repeat(40), detail: 'Retry' })
  expect(await service.read()).toMatchObject({ canRestart: true, canRetry: true })
})
it('a later push queued, building or failed does not block restarting into the build an earlier push installed', async () => {
  for (const phase of ['queued', 'checking', 'building', 'verifying', 'failed'] as const) {
    vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase, commit: 'c'.repeat(40), detail: null })
    expect((await setup().service.read()).canRestart, phase).toBe(true)
  }
})
it('never offers a restart while the next build is being swapped into the Applications folder', async () => {
  vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase: 'installing', commit: 'c'.repeat(40), detail: null })
  expect((await setup().service.read()).canRestart).toBe(false)
})
it('shows and retries a launch failure even when its state could not be saved', async () => {
  vi.mocked(queuePublished).mockRejectedValueOnce(new Error('State directory unavailable'))
  const { service, restart } = setup()
  await service.published('/repo', 'origin', 'main', 'c'.repeat(40))
  expect(await service.read()).toMatchObject({ state: { phase: 'failed', detail: expect.stringContaining('push succeeded') }, canRetry: true, canRestart: true })
  await service.apply()
  expect(restart).not.toHaveBeenCalled()
  expect(queuePublished).toHaveBeenLastCalledWith({ repo: '/repo', remote: 'origin', branch: 'main', commit: 'c'.repeat(40) }, { repository: '/repo/.git', tools: '/trusted/tools', retry: true })
})
it('keeps stage/development and unrelated repository state away from production updates', async () => {
  const disabled = setup(false, false); expect(await disabled.service.read()).toMatchObject({ canRestart: false, canRetry: false })
  vi.mocked(queuePublished).mockClear()
  await disabled.service.published('/repo', 'origin', 'main', 'c'.repeat(40)); expect(queuePublished).not.toHaveBeenCalled()
  vi.mocked(readUpdate).mockResolvedValue({ repository: '/other/.git', phase: 'failed', commit: 'b'.repeat(40), detail: null })
  expect((await setup().service.read()).state.phase).toBe('idle')
})

// Windows also offers a main pulled into the source checkout that no push announced.
describe('a newer main in the source checkout', () => {
  const MAIN = 'c'.repeat(40)
  const pulled = { repo: '/repo', remote: 'local', branch: 'main', commit: MAIN, version: '1.6.0' }
  const onWindows = (over: Partial<Parameters<typeof updateService>[0]> = {}) => setup(false, true, { offersPulledMain: true, installed: async () => null, ...over })
  afterEach(() => vi.restoreAllMocks())

  it('is never looked for where pulled mains are not offered, as on the Mac, or with updates off', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)

    expect((await setup().service.read()).available).toBeNull()
    expect((await setup(false, false, { offersPulledMain: true }).service.read()).available).toBeNull()
    expect(availableUpdate).not.toHaveBeenCalled()
  })

  it('is offered when main has moved past the running build', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)

    expect(await onWindows().service.read()).toMatchObject({ available: { version: '1.6.0', commit: MAIN }, state: { phase: 'idle' }, canRetry: false })
    expect(availableUpdate).toHaveBeenCalledWith('/repo/.git', 'a'.repeat(40))
  })

  it('is not offered once it is installed', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)

    expect((await onWindows({ installed: async () => ({ version: '1.6.0', commit: MAIN }) }).service.read()).available).toBeNull()
  })

  it('is not offered when the saved build is that main, so its failure is retried', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase: 'failed', commit: MAIN, detail: null })

    expect(await onWindows().service.read()).toMatchObject({ available: null, state: { phase: 'failed' }, canRetry: true })
  })

  it('is not offered while another build is under way', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    for (const phase of ['queued', 'checking', 'building', 'verifying', 'installing'] as const) {
      vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase, commit: 'd'.repeat(40), detail: null })

      expect((await onWindows().service.read()).available, phase).toBeNull()
    }
  })

  it('supersedes a failed build: the line is idle, with no retry, and Update builds main', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    vi.mocked(readUpdate).mockResolvedValue({ repository: '/repo/.git', phase: 'failed', commit: 'd'.repeat(40), detail: 'Update failed.' })
    const { service } = onWindows()

    expect(await service.read()).toMatchObject({ available: { version: '1.6.0', commit: MAIN }, state: { phase: 'idle', commit: null, detail: null }, canRetry: false })
    await service.apply()
    expect(queuePublished).toHaveBeenCalledOnce()
    expect(queuePublished).toHaveBeenCalledWith({ repo: '/repo', remote: 'local', branch: 'main', commit: MAIN }, { repository: '/repo/.git', tools: '/trusted/tools', retry: false })
  })

  it('is queued when Update is pressed', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    const { service, restart } = onWindows()

    await service.apply()

    expect(restart).not.toHaveBeenCalled()
    expect(queuePublished).toHaveBeenCalledWith({ repo: '/repo', remote: 'local', branch: 'main', commit: MAIN }, { repository: '/repo/.git', tools: '/trusted/tools', retry: false })
  })

  it('waits behind a restart into a build that is ready', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    const { service, restart } = onWindows({ installed: async () => ({ version: '1.5.2', commit: 'b'.repeat(40) }) })

    expect((await service.read()).available).toMatchObject({ commit: MAIN })
    await service.apply()

    expect(restart).toHaveBeenCalledOnce()
    expect(queuePublished).not.toHaveBeenCalled()
  })

  it('waits behind a retry of a push that failed to start at that same commit', async () => {
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    vi.mocked(queuePublished).mockRejectedValueOnce(new Error('State directory unavailable'))
    const { service } = onWindows()
    await service.published('/repo', 'origin', 'main', MAIN)

    expect(await service.read()).toMatchObject({ available: null, canRetry: true })
    await service.apply()

    expect(queuePublished).toHaveBeenLastCalledWith({ repo: '/repo', remote: 'origin', branch: 'main', commit: MAIN }, { repository: '/repo/.git', tools: '/trusted/tools', retry: true })
  })

  it('a look that fails is logged once a streak, offers nothing, and says so on the idle line', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    vi.mocked(availableUpdate).mockRejectedValue(new Error('git is missing'))
    const { service } = onWindows()
    const failures = () => logged.filter(line => line.includes('looking for a newer main failed')).length

    expect(await service.read()).toMatchObject({ available: null, state: { phase: 'idle', detail: UPDATE_TEXT.lookFailed } })
    now += 15_000
    await service.read()
    expect(availableUpdate).toHaveBeenCalledTimes(2)
    expect(failures()).toBe(1)
    expect(logged.join('')).toContain('git is missing')

    vi.mocked(availableUpdate).mockResolvedValueOnce(null)
    now += 15_000
    expect((await service.read()).state.detail).toBeNull()
    now += 15_000
    await service.read()
    expect(failures()).toBe(2)
  })

  it('is looked for once in 15 seconds, however often the control reads', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    vi.mocked(availableUpdate).mockResolvedValue(pulled)
    const { service } = onWindows()

    await service.read()
    now += 14_999
    expect((await service.read()).available).toMatchObject({ commit: MAIN })
    expect(availableUpdate).toHaveBeenCalledOnce()
    now += 1
    await service.read()
    expect(availableUpdate).toHaveBeenCalledTimes(2)
  })
})
