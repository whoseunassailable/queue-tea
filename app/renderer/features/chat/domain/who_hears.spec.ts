import { describe, expect, it } from 'vitest'

import type { ChatMessage } from '../../../../shared/chat'
import { helperJob } from '../../../test_support'
import { jobsHere, namedFirst, whoHears } from './who_hears'

const message = (over: Partial<ChatMessage>): ChatMessage => ({ id: 'm', at: 0, from: 'brewquest', to: null, text: '', ...over })
const question = { id: 'q1', kind: 'question' as const, questions: [] }
const permission = { id: 'p1', kind: 'permission' as const, tool: 'Bash', what: 'x', why: null, detail: null, also: null, isCut: false }

describe('whoHears', () => {
  it('is nobody in an empty chat', () => {
    expect(whoHears([], [])).toBeNull()
  })

  it('is the one who spoke last, or was spoken to last', () => {
    expect(whoHears([message({ from: 'tea-dd' })], [])).toEqual({ helper: 'tea-dd', turn: 'm' })
    expect(whoHears([message({ from: 'you', to: 'tea-cide' })], [])).toEqual({ helper: 'tea-cide', turn: 'm' })
    expect(whoHears([message({ from: 'you' })], [])).toEqual({ helper: 'brewquest', turn: 'm' })
  })

  it('is the helper that was just sent', () => {
    const card = { id: 'c', action: { kind: 'send' as const, helper: 'tea-dd' as const, order: 'x' }, title: '', lines: [], outcome: null }
    expect(whoHears([message({ card: { ...card, state: 'done' } })], [])?.helper).toBe('tea-dd')
    expect(whoHears([message({ card: { ...card, state: 'waiting' } })], [])?.helper).toBe('brewquest')
  })

  it('is a helper that waits for an answer, whatever it asked', () => {
    expect(whoHears([message({})], [helperJob({ helper: 'tea-dd', asks: [question] })])).toEqual({ helper: 'tea-dd', turn: 'q1' })
    expect(whoHears([message({})], [helperJob({ helper: 'tea-dd', asks: [permission] })])).toEqual({ helper: 'tea-dd', turn: 'p1' })
    expect(whoHears([message({})], [helperJob({ helper: 'tea-dd', asks: [question] }), helperJob({ helper: 'chai-pter', asks: [question] })])?.helper).toBe('brewquest')
  })
})

it('shows only work in this realm that goes on, and no merge', () => {
  const job = helperJob({ realm: 'a', status: 'working' })
  expect(jobsHere([job, { ...job, realm: 'b' }, { ...job, status: 'done' }, { ...job, merge: 'm' }], 'a')).toEqual([job])
})

it('is the helper that was sent after the last words, until something else is said', () => {
  const sent = helperJob({ helper: 'mocha-mockup', started: 10 })
  expect(whoHears([message({ from: 'tea-dd', at: 5 })], [sent])).toEqual({ helper: 'mocha-mockup', turn: 'mocha-mockup-10' })
  expect(whoHears([], [sent])?.helper).toBe('mocha-mockup')
  expect(whoHears([message({ from: 'you', to: 'tea-dd', at: 12 })], [sent])?.helper).toBe('tea-dd')
  expect(whoHears([message({ from: 'tea-dd', at: 5 })], [sent, helperJob({ helper: 'chai-pter', started: 11 })])?.helper).toBe('tea-dd')
})

it('hears the name the words begin with', () => {
  expect(namedFirst('@Mocha Mockup draw it')).toBe('mocha-mockup')
  expect(namedFirst(' @tea-dd')).toBe('tea-dd')
  for (const words of ['@tea-ddx', 'ask @Tea-DD', '@', '']) expect(namedFirst(words), words).toBeNull()
})
