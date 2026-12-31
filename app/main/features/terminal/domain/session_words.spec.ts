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
