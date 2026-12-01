import { describe, expect, it } from 'vitest'

import { TEACIDE_BLOCK } from '../../../../shared/teacide'
import { auditBlockOf, auditOfReply, findingOf } from './audit_reply'
import type { ReplyContext } from './audit_reply'

let ids = 0
const ctx = (over: Partial<ReplyContext> = {}): ReplyContext => ({ auditId: 'a-0000aaaa', mode: 'critique', evidence: ['e-0000aaaa', 'e-0000bbbb'], held: new Set(), newId: () => `f-${String((ids += 1)).padStart(8, '0')}`, ...over })
const raw = (over: Record<string, unknown> = {}) => ({
  title: 'Save looks disabled',
  place: 'Notes editor',
  category: 'visual',
  kind: 'visual-defect',
  severity: 'medium',
  priority: 'high',
  confidence: 'high',
  verification: 'seen',
  wrong: 'Grey on grey.',
  matters: 'People think it saved.',
  change: 'Use the primary colour.',
  evidence: ['E2'],
  test: 'Save has the primary colour.',
  points: 3,
  ...over,
})
const reply = (value: unknown) => `I looked at both screens.\n\n\`\`\`${TEACIDE_BLOCK}\n${JSON.stringify(value)}\n\`\`\``

describe('reading the block', () => {
  it('takes the last block tagged for Tea-cide', () => {
    expect(auditBlockOf(`${reply({ summary: 'first' })}\n${reply({ summary: 'last' })}`)).toEqual({ kind: 'found', value: { summary: 'last' } })
  })

  it('says why when there is no block or no JSON', () => {
    expect(auditBlockOf('All looks fine to me.')).toEqual({ kind: 'unreadable', why: 'no-block' })
    expect(auditBlockOf(`\`\`\`${TEACIDE_BLOCK}\n{ not json\n\`\`\``)).toEqual({ kind: 'unreadable', why: 'bad-json' })
    expect(auditOfReply(reply({ summary: 'no list' }), ctx())).toEqual({ kind: 'unreadable', why: 'not-an-audit' })
  })
})

describe('checking a finding', () => {
  it('keeps a finding that checks out, pointing its labels at the screenshots', () => {
    const checked = findingOf(raw(), ctx())

    expect(checked.ok).toBe(true)
    if (!checked.ok) return
    expect(checked.finding).toMatchObject({ auditId: 'a-0000aaaa', title: 'Save looks disabled', kind: 'visual-defect', verification: 'seen', evidence: ['e-0000bbbb'], priority: 'high', points: 3, status: 'open', decided: null, note: null, test: 'Save has the primary colour.' })
  })

  it('names the field that is missing or not one it knows', () => {
    expect(findingOf(raw({ change: '  ' }), ctx())).toEqual({ ok: false, why: 'change is missing' })
    expect(findingOf(raw({ severity: 'huge' }), ctx())).toEqual({ ok: false, why: 'severity is "huge"' })
    expect(findingOf('a string', ctx())).toEqual({ ok: false, why: 'not an object' })
  })

  it('marks down a finding with no screenshot behind it to an unverified hypothesis', () => {
    const checked = findingOf(raw({ evidence: ['E9'], verification: 'seen' }), ctx())

    expect(checked.ok && checked.finding).toMatchObject({ kind: 'hypothesis', verification: 'unseen', evidence: [], test: null })
  })

  it('lets a finding from the code stand without a screenshot', () => {
    const checked = findingOf(raw({ evidence: [], kind: 'functional-defect', verification: 'code', sources: ['app/x.ts:12'] }), ctx())

    expect(checked.ok && checked.finding).toMatchObject({ kind: 'functional-defect', verification: 'code', sources: ['app/x.ts:12'] })
  })

  it('never calls a confirmed defect unseen when it points at a screenshot', () => {
    const checked = findingOf(raw({ verification: 'unseen' }), ctx())

    expect(checked.ok && checked.finding.verification).toBe('partly')
  })

  it('gives a test only to a confirmed defect', () => {
    const checked = findingOf(raw({ kind: 'preference', test: 'Something' }), ctx())

    expect(checked.ok && checked.finding.test).toBeNull()
  })

  it('fills sensible defaults and trims lists', () => {
    const checked = findingOf(raw({ priority: 'urgent', points: 4, difficulty: 'tricky', criteria: ['a', 'a', '', 'b', 'c', 'd', 'e', 'f', 'g'], alternatives: [{ text: 'x', tradeoff: 'y' }, { text: '' }, 'z'] }), ctx())

    expect(checked.ok && checked.finding).toMatchObject({ priority: 'mid', points: 2, difficulty: 'medium', criteria: ['a', 'b', 'c', 'd', 'e', 'f'], alternatives: [{ text: 'x', tradeoff: 'y' }] })
  })
})

describe('reading an audit', () => {
  it('keeps the good findings, leaves out the rest with a reason, and skips a repeat', () => {
    const read = auditOfReply(reply({ summary: ' Two things. ', findings: [raw(), raw({ title: '' }), raw()] }), ctx())

    expect(read.kind).toBe('read')
    if (read.kind !== 'read') return
    expect(read.summary).toBe('Two things.')
    expect(read.findings).toHaveLength(1)
    expect(read.dropped).toEqual([
      { title: 'untitled', why: 'title is missing' },
      { title: 'Save looks disabled', why: 'reported twice' },
    ])
  })

  it('counts a finding Rohan already closed as held, not new', () => {
    const read = auditOfReply(reply({ summary: '', findings: [raw()] }), ctx({ held: new Set(['visual-defect|notes editor|save looks disabled']) }))

    expect(read.kind === 'read' && [read.findings.length, read.held]).toEqual([0, 1])
  })

  it('keeps a quick audit to its own limit', () => {
    const findings = Array.from({ length: 8 }, (_, i) => raw({ title: `Finding ${i}` }))
    const read = auditOfReply(reply({ summary: '', findings }), ctx({ mode: 'quick' }))

    expect(read.kind === 'read' && [read.findings.length, read.dropped.length]).toEqual([6, 2])
  })
})
