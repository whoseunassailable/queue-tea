import { describe, expect, it } from 'vitest'

import { audit, evidence, finding } from '../../../../renderer/features/teacide/test_fixtures'
import { emptyStore, isEvidence, isFinding, storeOf, withStatus } from './audit_shape'

describe('reading a Tea-cide file back', () => {
  it('keeps what checks out and leaves out the rest, one item at a time', () => {
    const good = audit()
    const store = storeOf({ format: 1, tray: [evidence(), evidence({ path: '../../etc/passwd' })], audits: [good, { ...good, id: 'nope' }, { ...good, id: 'a-test0002', findings: [finding(), { ...finding(), kind: 'rumour' }] }] })

    expect(store.tray).toHaveLength(1)
    expect(store.audits.map(a => a.id)).toEqual(['a-test0001', 'a-test0002'])
    expect(store.audits[1]!.findings).toHaveLength(1)
  })

  it('refuses a file that is not a Tea-cide store at all', () => {
    expect(() => storeOf({ format: 2, tray: [], audits: [] })).toThrow('not a Tea-cide store')
    expect(() => storeOf([])).toThrow()
    expect(storeOf(emptyStore())).toEqual(emptyStore())
  })

  it('accepts only screenshots in the vault and findings with every field', () => {
    expect(isEvidence(evidence({ path: `attachments/${'b'.repeat(64)}.webp` }))).toBe(true)
    expect(isEvidence(evidence({ path: `attachments/${'b'.repeat(64)}.pdf` }))).toBe(false)
    expect(isFinding(finding({ note: { id: 'n-1', title: 'T' }, status: 'sent' }))).toBe(true)
    expect(isFinding({ ...finding(), criteria: [1] })).toBe(false)
  })
})

describe('deciding', () => {
  it('changes one finding and dates the decision; back to open clears the date', () => {
    const audits = [audit({ findings: [finding(), finding({ id: 'f-test0002' })] })]
    const approved = withStatus(audits, 'f-test0002', 'approved', '2026-12-01T11:00:00Z')

    expect(approved.finding).toMatchObject({ id: 'f-test0002', status: 'approved', decided: '2026-12-01T11:00:00Z' })
    expect(approved.audits[0]!.findings[0]!.status).toBe('open')
    expect(withStatus(approved.audits, 'f-test0002', 'open', 'later').finding).toMatchObject({ status: 'open', decided: null })
    expect(withStatus(audits, 'f-gone0000', 'approved', 'x').finding).toBeNull()
  })

  it('remembers the note a sent finding went to', () => {
    const sent = withStatus([audit()], 'f-test0001', 'sent', 'now', { id: 'n-1', title: 'Findings' })

    expect(sent.finding?.note).toEqual({ id: 'n-1', title: 'Findings' })
  })
})
