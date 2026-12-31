import { describe, expect, it } from 'vitest'

import { HELPERS } from './helpers'

describe('the helpers, as their own files describe them', () => {
  it('reads all six helpers from the agents folder', () => {
    expect(HELPERS.map(h => h.id)).toEqual(['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-concile', 'tea-cide'])
    expect(HELPERS[0]).toMatchObject({ name: 'Commit Chai-n', role: 'Git', mention: '@queue-tea:commit-chai-n', kind: 'git', skills: ['git-workflow-and-versioning'] })
    expect(HELPERS[1]!.skills.length).toBeGreaterThan(1)
    expect(HELPERS[4]).toMatchObject({ name: 'Tea-Concile', role: 'Merges', mention: '@queue-tea:tea-concile', kind: 'reconcile', skills: ['tea-concile'] })
    expect(HELPERS[4]!.summary.startsWith('Use when')).toBe(true)
    expect(HELPERS[5]).toMatchObject({ name: 'Tea-cide', role: 'Decisions', mention: '@queue-tea:tea-cide', kind: 'decide' })
  })

  it('drops the sentence that only names the helper', () => {
    expect(HELPERS[3]!.summary.startsWith('Use for every feature')).toBe(true)
  })

  it('has a logo for each', () => {
    for (const helper of HELPERS) expect(helper.logo).not.toBe('')
  })
})
