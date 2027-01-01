import { describe, expect, it } from 'vitest'

import { isTaken, pasted, wordsOf } from './session_words'

describe('words for a session', () => {
  it('keeps the line breaks and takes out what a terminal would obey', () => {
    expect(wordsOf(' one\r\ntwo\rthree\x1b[A\x03\x07 ')).toBe('one\ntwo\nthree[A')
    // An end of paste inside the words would let the rest run as keys.
    expect(pasted(wordsOf('a\x1b[201~\rrm'))).toBe('\x1b[200~a[201~\nrm\x1b[201~')
  })

  it('knows they landed by what was drawn, through colours and moves', () => {
    expect(isTaken('\x1b[2K\x1b[1G> \x1b[1muse\x1b[1Cthe\x1b[0m parser', 'use the parser, please')).toBe(true)
    expect(isTaken('[Pasted text #1 +4 lines]', 'a\nb\nc')).toBe(true)
    expect(isTaken('\x1b]0;use the parser\x07Do you want to proceed?', 'use the parser')).toBe(false)
    expect(isTaken('', 'use the parser')).toBe(false)
  })
})

describe('a session that asks something', () => {
  const asks = 'Do you want to proceed?\r\n \x1b[36m❯ 1. Yes\x1b[0m\r\n   2. No, and tell Claude what to do'
  it.each(['No', 'Yes', '1', '2', '2. No', '1. Yes', 'Do you want to proceed?'])('is not answered by "%s"', words => {
    expect(isTaken(asks, words)).toBe(false)
  })
  it('is not answered through a note of a paste in the command it shows', () => {
    expect(isTaken(`echo "[Pasted text #1]"\r\n${asks}`, 'use the parser')).toBe(false)
  })
  it('is told from a box holding words that begin with a number', () => {
    expect(isTaken('❯ 1. fix the parser 2. test it', '1. fix the parser\n2. test it')).toBe(true)
    expect(isTaken('› go on', 'go on')).toBe(true)
    // The footer names a model, whose version is no answer of a list.
    expect(isTaken('› 1. Fix the parser\r\n\r\n  gpt-5.2-codex high · 98% left', '1. Fix the parser')).toBe(true)
  })
  it('is not answered by words that are its first answer, wherever the next one is drawn', () => {
    expect(isTaken('› 1. Yes\x1b[12;3H2. No', '1. Yes')).toBe(false)
  })
})
