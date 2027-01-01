import { describe, expect, it } from 'vitest'

import { readWords, withoutName } from './read_words'
import type { Asked, HelperName } from './read_words'

/** What each text was read as, to compare with one request for all of them. */
const askedIn = (texts: string[]) => Object.fromEntries(texts.map(t => [t, readWords(t).asked]))
const each = (texts: string[], asked: Asked | null) => Object.fromEntries(texts.map(t => [t, asked]))

/** Each priority as it is said, and what it means. */
const PRIORITIES = [['urgent', 'urgent'], ['high', 'high'], ['mid', 'mid'], ['medium', 'mid'], ['okay', 'okay'], ['low', 'low']] as const

describe('who it is for', () => {
  it('is the helper named, in any case, with the - left out or a space', () => {
    const names: Record<HelperName, string[]> = {
      'brewquest': ['@brewquest', '@BrewQuest'],
      'tea-ch': ['@tea-ch', '@teach', '@Tea ch'],
      'tea-cide': ['@tea-cide', '@teacide', '@tea cide'],
      'tea-dd': ['@Tea-DD', '@teadd', '@tea dd'],
      'tea-concile': ['@tea-concile', '@teaconcile', '@TEA CONCILE'],
      'mocha-mockup': ['@mocha-mockup', '@mochamockup', '@Mocha Mockup'],
      'chai-pter': ['@chai-pter', '@chaipter', '@Chai pter'],
      'commit-chai-n': ['@commit-chai-n', '@commitchain', '@Commit Chai n'],
    }
    for (const [to, written] of Object.entries(names)) for (const name of written) expect({ name, ...readWords(`${name} status`) }).toEqual({ name, to, asked: { kind: 'status' }, words: 'status' })
  })

  it('takes the spaces, commas and colons after the name out of the words, which may be none', () => {
    for (const typed of ['@tea-dd, status', '@tea-dd: status', '@tea-dd   status', '@tea-dd,status']) expect({ typed, ...readWords(typed) }).toEqual({ typed, to: 'tea-dd', asked: { kind: 'status' }, words: 'status' })
    expect(readWords('@tea-dd')).toEqual({ to: 'tea-dd', asked: null, words: '' })
  })

  it('is nobody when the name goes on, or is not known', () => {
    for (const typed of ['@tea-ching status', '@teaching status', '@tea-dd2 status', '@bob status']) expect({ typed, ...readWords(typed) }).toEqual({ typed, to: null, asked: null, words: typed })
  })

  it('is nobody when the name comes later in the text', () => {
    expect(readWords('ask @tea-dd for help')).toEqual({ to: null, asked: null, words: 'ask @tea-dd for help' })
    expect(readWords('start @tea-dd')).toEqual({ to: null, asked: { kind: 'start', what: '@tea-dd' }, words: 'start @tea-dd' })
  })
})

describe('the words', () => {
  it('are trimmed, with every run of spaces and line breaks made one space, and otherwise as typed', () => {
    expect(readWords('  hello \n\n  big   world\r\n ').words).toBe('hello big world')
    expect(readWords('@tea-dd  hello \n big   world ').words).toBe('hello big world')
    expect(readWords('Please Start the Parser?').words).toBe('Please Start the Parser?')
  })
})

describe('a request in fixed words', () => {
  it.each<[string, Asked, string[]]>([
    ['help', { kind: 'help' }, ['help', 'what can you do']],
    ['the status', { kind: 'status' }, ['status', 'what is running', "what's running", 'what are you doing']],
    ['what can start', { kind: 'ready' }, ['what can start', 'what can run in parallel', 'what tasks can run in parallel', 'what quests can run in parallel', "what's next", 'what is next']],
    ['starting everything', { kind: 'start', what: 'all' }, ['start all', 'start all quests', 'start all eligible quests', 'start everything']],
    ['pausing everything', { kind: 'putBackAll', priority: null }, ['pause all quests', 'pause all', 'put all back']],
    ['the memories', { kind: 'memories' }, ['what do you remember', 'what do you know']],
  ])('asks for %s', (_, asked, texts) => {
    const all = texts.flatMap(t => [t, t.toUpperCase(), `${t}?`, `please ${t}.`])

    expect(askedIn(all)).toEqual(each(all, asked))
  })

  it('asks for the work of a day or this week', () => {
    for (const [said, when] of [['today', 'today'], ['yesterday', 'yesterday'], ['this week', 'week']] as const) {
      const texts = [`what did we do ${said}`, `what did we work on ${said}`, `What were we working on ${said}?`]

      expect(askedIn(texts)).toEqual(each(texts, { kind: 'worked', when }))
    }
  })

  it('pauses all quests of each priority', () => {
    for (const [said, priority] of PRIORITIES) {
      const texts = [`pause all ${said} quests`, `pause all ${said}-priority quests`, `Pause all ${said.toUpperCase()} priority quests!`]

      expect(askedIn(texts)).toEqual(each(texts, { kind: 'putBackAll', priority }))
    }
  })
})

describe('a request about something', () => {
  it.each<[string, Asked, string[]]>([
    ['starting it', { kind: 'start', what: 'the Parser' }, ['start the Parser', 'START the Parser']],
    ['putting it back', { kind: 'putBack', what: 'the Parser' }, ['pause the Parser', 'put the Parser back', 'put back the Parser']],
    ['why it waits', { kind: 'why', what: 'the Parser' }, ['why is the Parser waiting', 'why is the Parser failing', 'why is the Parser blocked', 'why is the Parser sealed', 'explain the Parser']],
    ['opening it', { kind: 'open', what: 'src/App.ts' }, ['open src/App.ts', 'open file src/App.ts', 'open the file src/App.ts']],
    ['adding it', { kind: 'add', title: 'Fix the Parser' }, ['add quest Fix the Parser', 'add a quest Fix the Parser', 'new quest Fix the Parser', 'add quest: Fix the Parser', 'add a quest: Fix the Parser', 'new quest: Fix the Parser']],
    ['remembering it', { kind: 'remember', what: 'we use Tabs' }, ['remember we use Tabs', 'remember that we use Tabs']],
    ['forgetting it', { kind: 'forget', what: 'the Tabs' }, ['forget the Tabs']],
  ])('asks for %s, and keeps the case', (_, asked, texts) => {
    const all = texts.flatMap(t => [t, `${t}.`, `${t}!`, `${t}?`, `please ${t}`, `Please   ${t}`])

    expect(askedIn(all)).toEqual(each(all, asked))
  })

  it('sets each priority', () => {
    for (const [said, to] of PRIORITIES) {
      const texts = [`set the Parser to ${said}`, `make the Parser ${said}`, `set the Parser to ${said} priority`, `make the Parser ${said.toUpperCase()} priority.`]

      expect(askedIn(texts)).toEqual(each(texts, { kind: 'priority', what: 'the Parser', to }))
    }
  })

  it('takes everything up to the last priority as what it is about', () => {
    expect(readWords('set back to high to low').asked).toEqual({ kind: 'priority', what: 'back to high', to: 'low' })
    expect(readWords('make the high score high').asked).toEqual({ kind: 'priority', what: 'the high score', to: 'high' })
    expect(readWords('make high contrast low priority').asked).toEqual({ kind: 'priority', what: 'high contrast', to: 'low' })
  })

  it('leaves out double quotes around all of it, and keeps those inside', () => {
    expect(readWords('start "the Parser".').asked).toEqual({ kind: 'start', what: 'the Parser' })
    expect(readWords('add quest: "Fix the Parser"').asked).toEqual({ kind: 'add', title: 'Fix the Parser' })
    expect(readWords('set "the Parser" to high').asked).toEqual({ kind: 'priority', what: 'the Parser', to: 'high' })
    expect(readWords('start the "big" parser').asked).toEqual({ kind: 'start', what: 'the "big" parser' })
  })

  it('takes a curly apostrophe for a straight one', () => {
    expect(readWords('what\u2019s running').asked).toEqual({ kind: 'status' })
    expect(readWords('what\u2019s next?').asked).toEqual({ kind: 'ready' })
  })

  it('is none when what it is about has a line break, though the words read as one line', () => {
    expect(readWords('add quest fix\nthe parser')).toEqual({ to: null, asked: null, words: 'add quest fix the parser' })
    expect(readWords('@tea-dd remember we use\r\ntabs').asked).toBeNull()
  })

  it('passes over a line break that is not in what it is about', () => {
    expect(readWords('start the parser\n').asked).toEqual({ kind: 'start', what: 'the parser' })
    expect(readWords('what is\nrunning').asked).toEqual({ kind: 'status' })
  })

  it('takes 300 characters and no more', () => {
    expect(readWords(`remember ${'a'.repeat(300)}`).asked).toEqual({ kind: 'remember', what: 'a'.repeat(300) })
    expect(readWords(`remember ${'a'.repeat(301)}`).asked).toBeNull()
  })
})

describe('no request it knows', () => {
  it.each([
    ['nothing to act on', ['', 'start', 'start?', 'pause', 'put back', 'explain', 'open', 'add quest', 'add quest:', 'remember', 'forget', 'set to high', 'make high', 'why is waiting']],
    ['other words before or after', ['should I start the parser?', 'restart the app', "don't start all", 'status of the parser', 'help me', 'so what is next', 'startall']],
    ['something else after the same start', ['why is the sky blue', 'set the timer to 5', 'make it faster', 'what did we do last month', 'what can you see']],
  ])('has %s', (_, texts) => {
    expect(askedIn(texts)).toEqual(each(texts, null))
  })
})

it('takes the name off and leaves the words as they were typed', () => {
  expect(withoutName(' @Mocha Mockup, draw it\n\nin two ways ')).toBe('draw it\n\nin two ways')
  expect(withoutName('ask @tea-dd')).toBe('ask @tea-dd')
})
