import { describe, expect, it } from 'vitest'

import { t } from '../../l10n/en'
import { totalsOf } from './totals'

const GAME = { level: 3, gold: 525, streak: 1 }

describe('the game totals', () => {
  it('are known when every record reads', () => {
    expect(totalsOf(GAME, [])).toEqual({ kind: 'known', game: GAME })
  })

  it("are unknown when a record can't be read, naming it and the realm to open", () => {
    expect(totalsOf(GAME, [{ key: 'demo-abc123', name: 'demo' }])).toEqual({ kind: 'unknown', line: t.unreadable.line(['demo']), count: 1, open: { key: 'demo-abc123', name: 'demo' } })
    expect(t.unreadable.line(['demo'])).toBe("demo's record couldn't be read")
  })

  it('with several unreadable, name them all and open the first', () => {
    const totals = totalsOf(GAME, [
      { key: 'a-111111', name: 'a' },
      { key: 'b-222222', name: 'b' },
    ])

    expect(totals).toMatchObject({ kind: 'unknown', line: "2 records couldn't be read: a, b", count: 2, open: { key: 'a-111111' } })
  })

  it("never carry the rest's sum while unknown", () => {
    expect(totalsOf({ ...GAME, level: 1, gold: 0 }, [{ key: 'demo-abc123', name: 'demo' }])).not.toHaveProperty('game')
  })
})
