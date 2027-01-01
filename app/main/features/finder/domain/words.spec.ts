import { describe, expect, it } from 'vitest'

import { isNear, stemOf, wordsIn } from './words'

describe('the words of a text', () => {
  it('opens names in code and keeps them whole too', () => {
    expect(wordsIn('const STALE_MS = readFile(draw_diagram)')).toEqual(expect.arrayContaining(['stale', 'readfile', 'read', 'file', 'draw', 'diagram', 'drawdiagram', 'stalems'].map(stemOf)))
  })

  it('opens a name that begins with capitals', () => {
    expect(wordsIn('HTMLPage')).toEqual(expect.arrayContaining(['html', 'page']))
  })

  it('leaves out the words every sentence has', () => {
    expect(wordsIn('where is the file that we have')).toEqual(['file'])
  })

  it('reads letters with marks as the plain ones', () => {
    expect(wordsIn('Café')).toEqual(wordsIn('cafe'))
  })

  it('keeps numbers, and drops single letters', () => {
    expect(wordsIn('a 90 s rule, 1_000 x')).toEqual(['90', 'rule', '1000'])
  })

  it('reads other scripts', () => {
    expect(wordsIn('поиск заметок')).toHaveLength(2)
  })
})

describe('one form for the forms of a word', () => {
  it.each([
    ['backups', 'backup'], ['diagrams', 'diagram'], ['searches', 'search'], ['copies', 'copy'], ['merging', 'merge'], ['merged', 'merge'], ['stopped', 'stop'], ['stopping', 'stop'],
    ['remembered', 'remember'], ['decides', 'decide'], ['signing', 'sign'], ['notes', 'note'], ['drawing', 'draw'],
  ])('%s and %s', (one, other) => {
    expect(stemOf(one)).toBe(stemOf(other))
  })

  it.each([['class', 'clas'], ['status', 'statu'], ['this', 'thi'], ['ring', 'r'], ['red', 'r']])('leaves %s alone', (word, not) => {
    expect(stemOf(word)).not.toBe(not)
  })
})

describe('a word that is nearly another', () => {
  it.each([['calender', 'calendar'], ['serach', 'search'], ['diagarm', 'diagram'], ['termnal', 'terminal'], ['backupp', 'backup']])('%s is %s', (typed, meant) => {
    expect(isNear(typed, meant)).toBe(true)
  })

  it.each([['note', 'rope'], ['cat', 'car'], ['quest', 'tests'], ['merge', 'large'], ['start', 'stars1']])('%s is not %s', (typed, other) => {
    expect(isNear(typed, other)).toBe(false)
  })
})
