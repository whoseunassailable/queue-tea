import { describe, expect, it } from 'vitest'

import { planOf } from './ready_waiting'
import type { Plan, QueuedQuest, RunningQuest } from './ready_waiting'

const queued = (id: string, over: Partial<QueuedQuest> = {}): QueuedQuest => ({ id, title: `Quest ${id}`, waitsFor: [], note: null, score: 0, ...over })
const running = (id: string): RunningQuest => ({ id, title: `Quest ${id}` })
const ready = (plan: Plan) => plan.ready.map(q => q.id)
const waiting = (plan: Plan) => plan.waiting.map(q => q.id)
const whyOf = (plan: Plan, id: string) => plan.waiting.find(q => q.id === id)?.why

describe('a large board', () => {
  it('is planned at once, however many ways its quests hang together', () => {
    // Twenty rows of five, each waiting for the whole row before it: 5 to the 20th routes.
    const ids = Array.from({ length: 20 }, (_, row) => [0, 1, 2, 3, 4].map(n => `${row}-${n}`))
    const board = ids.flatMap((row, at) => row.map(id => queued(id, { waitsFor: ids[at - 1] ?? [] })))
    const plan = planOf(board, [])
    expect(ready(plan)).toEqual(ids[0])
    expect(waiting(plan)).toHaveLength(95)
  }, 2_000)

  it('finds every loop, also two that share a quest', () => {
    const plan = planOf([queued('in', { waitsFor: ['a'] }), queued('a', { waitsFor: ['b', 'c'] }), queued('b', { waitsFor: ['a'] }), queued('c', { waitsFor: ['a', 'd'] }), queued('d')], [])
    expect(plan.waiting.filter(one => one.why.kind === 'loop').map(one => one.id)).toEqual(['a', 'b', 'c'])
    expect(whyOf(plan, 'in')).toEqual({ kind: 'after', titles: ['Quest a'] })
  })
})

describe('what can start now', () => {
  it('is nothing when nothing is queued', () => {
    expect(planOf([], [running('r')])).toEqual({ ready: [], waiting: [] })
  })

  it('is what nothing holds, by its id and title only', () => {
    expect(planOf([queued('a', { score: 5 })], [])).toEqual({ ready: [{ id: 'a', title: 'Quest a' }], waiting: [] })
  })

  it('has the highest score first, and equal scores in the order given', () => {
    expect(ready(planOf([queued('a', { score: 1 }), queued('b', { score: 9 }), queued('c', { score: 5 }), queued('d', { score: 9 })], []))).toEqual(['b', 'd', 'c', 'a'])
  })

  it('takes a quest that is neither queued nor running for finished', () => {
    expect(ready(planOf([queued('a', { waitsFor: ['done', 'gone'] })], [running('r')]))).toEqual(['a'])
  })

  it('passes over a note with only spaces', () => {
    expect(ready(planOf([queued('a', { note: '' }), queued('b', { note: '  ' })], []))).toEqual(['a', 'b'])
  })
})

describe('why a quest waits', () => {
  it('names the quests that hold it, queued or running, in the order it waits for them, each once', () => {
    const plan = planOf([queued('a', { waitsFor: ['r', 'done', 'b', 'r'] }), queued('b')], [running('r')])

    expect(whyOf(plan, 'a')).toEqual({ kind: 'after', titles: ['Quest r', 'Quest b'] })
    expect(ready(plan)).toEqual(['b'])
  })

  it('names only what holds it directly', () => {
    expect(whyOf(planOf([queued('a', { waitsFor: ['b'] }), queued('b', { waitsFor: ['c'] }), queued('c')], []), 'a')).toEqual({ kind: 'after', titles: ['Quest b'] })
  })

  it('gives its note, trimmed, before any other reason', () => {
    const plan = planOf([queued('a', { note: ' after the call ', waitsFor: ['b'] }), queued('b', { note: 'ask first', waitsFor: ['b'] }), queued('c', { note: 'later' })], [])

    expect(plan.waiting.map(q => [q.id, q.why])).toEqual([['a', { kind: 'note', note: 'after the call' }], ['b', { kind: 'note', note: 'ask first' }], ['c', { kind: 'note', note: 'later' }]])
  })

  it('is a loop when it waits for itself, directly or through others', () => {
    expect(planOf([queued('a', { waitsFor: ['a'] })], []).waiting).toEqual([{ id: 'a', title: 'Quest a', why: { kind: 'loop' } }])

    const plan = planOf([queued('a', { waitsFor: ['b'] }), queued('b', { waitsFor: ['c'] }), queued('c', { waitsFor: ['a'] })], [])

    expect(plan).toEqual({ ready: [], waiting: ['a', 'b', 'c'].map(id => ({ id, title: `Quest ${id}`, why: { kind: 'loop' } })) })
  })

  it('is a loop also when a running quest holds it', () => {
    expect(whyOf(planOf([queued('a', { waitsFor: ['r', 'a'] })], [running('r')]), 'a')).toEqual({ kind: 'loop' })
  })

  it('is a loop through a quest that has a note', () => {
    const plan = planOf([queued('a', { waitsFor: ['b'] }), queued('b', { waitsFor: ['a'], note: 'later' })], [])

    expect([whyOf(plan, 'a'), whyOf(plan, 'b')]).toEqual([{ kind: 'loop' }, { kind: 'note', note: 'later' }])
  })

  it('is no loop for a quest that only waits for one in a loop', () => {
    const plan = planOf([queued('a', { waitsFor: ['b'] }), queued('b', { waitsFor: ['c'] }), queued('c', { waitsFor: ['b'] })], [])

    expect([whyOf(plan, 'a'), whyOf(plan, 'b'), whyOf(plan, 'c')]).toEqual([{ kind: 'after', titles: ['Quest b'] }, { kind: 'loop' }, { kind: 'loop' }])
  })
})

describe('the order of what waits', () => {
  it('has what waits for a quest, then for a note, then loops', () => {
    const quests = [
      queued('loop', { waitsFor: ['loop'], score: 9 }),
      queued('note 1', { note: 'later', score: 1 }),
      queued('note 2', { note: 'later', score: 9 }),
      queued('after', { waitsFor: ['best'] }),
      queued('best', { score: 9 }),
    ]
    const plan = planOf(quests, [])

    expect(ready(plan)).toEqual(['best'])
    expect(waiting(plan)).toEqual(['after', 'note 1', 'note 2', 'loop'])
  })

  it('has a quest after the waiting one it waits for', () => {
    expect(waiting(planOf([queued('d', { waitsFor: ['c'] }), queued('c', { waitsFor: ['b'] }), queued('b', { waitsFor: ['a'] }), queued('a')], []))).toEqual(['b', 'c', 'd'])
  })

  it('has a quest after every waiting one it waits for when there are several', () => {
    const quests = [queued('e', { waitsFor: ['d', 'b'] }), queued('d', { waitsFor: ['b', 'c'] }), queued('c', { waitsFor: ['a'] }), queued('b', { waitsFor: ['a'] }), queued('a')]
    const order = waiting(planOf(quests, []))
    const early = quests.flatMap(q => q.waitsFor.filter(id => order.includes(id) && order.indexOf(id) > order.indexOf(q.id)).map(id => `${q.id} came before ${id}`))

    expect([...order].sort()).toEqual(['b', 'c', 'd', 'e'])
    expect(early).toEqual([])
  })

  it('keeps the order given, whatever their scores, for those that wait only for quests that can start', () => {
    expect(waiting(planOf([queued('z', { waitsFor: ['a'], score: 1 }), queued('m', { waitsFor: ['a'], score: 2 }), queued('b', { waitsFor: ['a'], score: 9 }), queued('a')], []))).toEqual(['z', 'm', 'b'])
  })
})

describe('what it was given', () => {
  it('is not changed', () => {
    const quests = [queued('a', { waitsFor: ['b', 'c'], score: 1 }), queued('b', { score: 2, note: ' x ' }), queued('c', { score: 3 })]
    const others = [running('r')]
    const before = structuredClone({ quests, others })

    planOf(quests, others)

    expect({ quests, others }).toEqual(before)
  })
})
