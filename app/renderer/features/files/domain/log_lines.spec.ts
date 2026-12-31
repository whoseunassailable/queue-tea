import { describe, expect, it } from 'vitest'

import { logCounts, logLinesOf, logShown } from './log_lines'
import type { LogLevel, LogLine } from './log_lines'

const levelOf = (text: string) => logLinesOf(text)[0]?.level
/** Each text with the level it was read as, to compare with one level for all of them. */
const levelsOf = (texts: string[]) => Object.fromEntries(texts.map(t => [t, levelOf(t)]))
const each = (texts: string[], level: LogLevel) => Object.fromEntries(texts.map(t => [t, level]))
const textsOf = (lines: LogLine[]) => lines.map(l => l.text)

describe('a log as lines', () => {
  it('numbers the lines from 1', () => {
    expect(logLinesOf('one\ntwo')).toEqual([{ number: 1, text: 'one', level: 'none' }, { number: 2, text: 'two', level: 'none' }])
  })

  it('ends a line with either kind of line break, and leaves it out of the text', () => {
    expect(textsOf(logLinesOf('one\r\ntwo\nthree\r\n'))).toEqual(['one', 'two', 'three'])
  })

  it('starts no line after the last line break, and keeps empty lines before it', () => {
    expect(textsOf(logLinesOf('one\n'))).toEqual(['one'])
    expect(textsOf(logLinesOf('one\n\ntwo\n'))).toEqual(['one', '', 'two'])
  })

  it('has no lines for empty text', () => {
    expect(logLinesOf('')).toEqual([])
  })

  it('takes colour codes out of the text', () => {
    expect(textsOf(logLinesOf('\u001b[32mok\u001b[0m done \u001b[1;31mnow\u001b[0m'))).toEqual(['ok done now'])
  })

  it('leaves brackets that are no colour code', () => {
    expect(textsOf(logLinesOf('[32m] list[0]'))).toEqual(['[32m] list[0]'])
  })
})

describe('the level of a line', () => {
  it.each<[LogLevel, string[]]>([
    ['error', ['error', 'err', 'fatal', 'critical', 'panic']],
    ['warn', ['warn', 'warning']],
    ['info', ['info', 'notice']],
    ['debug', ['debug', 'trace', 'verbose']],
  ])('is %s for each of its words, in any case', (level, words) => {
    const texts = words.flatMap(w => [`at ${w} it ran`, `[${w.toUpperCase()}] it ran`, `${w}: it ran`])

    expect(levelsOf(texts)).toEqual(each(texts, level))
  })

  it('comes from the word that stands earliest in the line', () => {
    expect(levelsOf(['info: found an error', 'warning before error', 'debug info warn error'])).toEqual({ 'info: found an error': 'info', 'warning before error': 'warn', 'debug info warn error': 'debug' })
  })

  it('needs a whole word, with no letter, digit or _ touching it', () => {
    const texts = ['terror', 'errored', 'error_code', 'my_error', 'error2', '2error', 'information', 'stacktrace', 'forewarn']

    expect(levelsOf(texts)).toEqual(each(texts, 'none'))
  })

  it('is read without the colour codes around the word', () => {
    expect(levelOf('\u001b[31mERROR\u001b[0m it broke')).toBe('error')
  })

  it('looks at the first 200 characters only', () => {
    expect(levelOf(`${'-'.repeat(194)} error`)).toBe('error')
    expect(levelOf(`${'-'.repeat(195)} error`)).toBe('none')
    expect(levelOf(`${'-'.repeat(200)} error`)).toBe('none')
  })

  it('passes over a word directly after a lone 0, and reads on', () => {
    expect(levelsOf(['0 errors', '0 error', 'found 0 warnings', '0 errors, 1 warning', '0 warnings, 2 errors'])).toEqual({ '0 errors': 'none', '0 error': 'none', 'found 0 warnings': 'none', '0 errors, 1 warning': 'warn', '0 warnings, 2 errors': 'error' })
  })

  it('counts a word after a number or a time that only ends in 0', () => {
    expect(levelsOf(['10 errors', '20 warnings', '100 error', '10:00 ERROR it broke', '12:30 WARN slow'])).toEqual({ '10 errors': 'error', '20 warnings': 'warn', '100 error': 'error', '10:00 ERROR it broke': 'error', '12:30 WARN slow': 'warn' })
  })

  it('counts the plurals only directly after a number', () => {
    expect(levelsOf(['3 errors', '2 warnings', '1 ERRORS'])).toEqual({ '3 errors': 'error', '2 warnings': 'warn', '1 ERRORS': 'error' })
    expect(levelsOf(['errors', 'no errors found', 'Warnings: see below'])).toEqual({ 'errors': 'none', 'no errors found': 'none', 'Warnings: see below': 'none' })
  })
})

describe('counts in a line that starts with a time', () => {
  it('are read as anywhere else', () => {
    expect(levelsOf(['10:00 3 errors', 'build: 2 warnings', 'done: 0 errors', '10:00 INFO 0 errors', '10:00 0 error, 1 warning'])).toEqual({ '10:00 3 errors': 'error', 'build: 2 warnings': 'warn', 'done: 0 errors': 'none', '10:00 INFO 0 errors': 'info', '10:00 0 error, 1 warning': 'warn' })
  })

  it('count only with one space between', () => {
    expect(levelsOf(['3  errors', '0  error'])).toEqual({ '3  errors': 'none', '0  error': 'error' })
  })
})

describe('lines that belong to the line before', () => {
  it('gives a stack trace the level of its error, each line from the one before', () => {
    expect(logLinesOf('error: it broke\n    at one\n\tat two\ndone').map(l => l.level)).toEqual(['error', 'error', 'error', 'none'])
  })

  it('lets an indented line keep a level of its own', () => {
    expect(logLinesOf('error: it broke\n  info: trying again\n  still trying').map(l => l.level)).toEqual(['error', 'info', 'info'])
  })

  it('has no level to take from a line without one, or at the start', () => {
    expect(logLinesOf('  at one\nplain\n  at two').map(l => l.level)).toEqual(['none', 'none', 'none'])
  })

  it('stops at an empty line', () => {
    expect(logLinesOf('error: it broke\n\n  at one').map(l => l.level)).toEqual(['error', 'none', 'none'])
  })
})

describe('the lines that show', () => {
  const lines = logLinesOf('info: server started\nerror: Port taken\nwarn: slow disk\nplain port text\nerror: disk full')
  const numbers = (levels: LogLevel[], words: string) => logShown(lines, { levels, words }).map(l => l.number)

  it('are all of them without levels or words', () => {
    expect(logShown(lines, { levels: [], words: '' })).toEqual(lines)
  })

  it('have one of the levels, in the order of the log', () => {
    expect(numbers(['warn', 'error'], '')).toEqual([2, 3, 5])
    expect(numbers(['none'], '')).toEqual([4])
  })

  it('hold every word, in any case and any order', () => {
    expect(numbers([], 'PORT')).toEqual([2, 4])
    expect(numbers([], 'port')).toEqual([2, 4])
    expect(numbers([], 'Taken port')).toEqual([2])
    expect(numbers([], 'port disk')).toEqual([])
  })

  it('pass over extra spaces between the words', () => {
    expect(numbers([], '  disk   full ')).toEqual([5])
  })

  it('need both the level and the words', () => {
    expect(numbers(['error'], 'disk')).toEqual([5])
  })
})

describe('the count of each level', () => {
  it('has a number for every level, 0 included', () => {
    expect(logCounts(logLinesOf('error a\nerror b\nwarn c\nplain'))).toEqual({ error: 2, warn: 1, info: 0, debug: 0, none: 1 })
    expect(logCounts([])).toEqual({ error: 0, warn: 0, info: 0, debug: 0, none: 0 })
  })
})

describe('a log that a program drew in a terminal', () => {
  it('shows no codes at all, and a line that was written over as it ended', () => {
    const lines = logLinesOf('\u001b[?25l10%\r50%\r100%\u001b[?25h\r\n\u001b]8;;http://a.b\u0007error: link\u001b]8;;\u0007\nlast\n')
    expect(lines).toEqual([
      { number: 1, text: '100%', level: 'none' },
      { number: 2, text: 'error: link', level: 'error' },
      { number: 3, text: 'last', level: 'none' },
    ])
  })
})
