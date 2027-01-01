import { describe, expect, it } from 'vitest'

import { looksSecret, matching, MEMORY_CHARS, MEMORY_COUNT, readMemories, remembered, without } from './memory'
import type { Memory } from './memory'

const memory = (id: string, text = `note ${id}`, at = 1): Memory => ({ id, text, at })
const many = (count: number) => Array.from({ length: count }, (_, i) => memory(`m${i}`))
const secretsAmong = (texts: string[]) => texts.filter(looksSecret)

// Put together here, so no scanner takes this file for a leak.
const PEM = (what: string) => `-----${'BEGIN'} ${what}-----`

describe('remembering', () => {
  it('has room for 50 memories of 300 characters', () => {
    expect([MEMORY_COUNT, MEMORY_CHARS]).toEqual([50, 300])
  })

  it('adds the new one at the end', () => {
    expect(remembered([memory('a')], 'Use tabs', 'b', 7)).toEqual({ ok: true, memories: [memory('a'), { id: 'b', text: 'Use tabs', at: 7 }] })
  })

  it('trims the text and makes every run of spaces and line breaks one space', () => {
    expect(remembered([], '  Use   tabs\n\nand\r\nno   semicolons \n', 'a', 1)).toEqual({ ok: true, memories: [memory('a', 'Use tabs and no semicolons')] })
  })

  it('refuses text with nothing in it', () => {
    expect(remembered([], '', 'a', 1)).toEqual({ ok: false, why: 'empty' })
    expect(remembered([], '  \n  ', 'a', 1)).toEqual({ ok: false, why: 'empty' })
  })

  it('takes 300 characters and refuses 301, counted after the spaces are taken out', () => {
    expect(remembered([], 'a'.repeat(300), 'a', 1).ok).toBe(true)
    expect(remembered([], 'a'.repeat(301), 'a', 1)).toEqual({ ok: false, why: 'long' })
    expect(remembered([], `a${' '.repeat(400)}b`, 'a', 1)).toEqual({ ok: true, memories: [memory('a', 'a b')] })
  })

  it('refuses a secret', () => {
    expect(remembered([], 'the password is hunter2', 'a', 1)).toEqual({ ok: false, why: 'secret' })
  })

  it('refuses what is known already, in any case and with other spaces', () => {
    expect(remembered([memory('a', 'Use tabs')], ' use   TABS ', 'b', 2)).toEqual({ ok: false, why: 'known' })
  })

  it('takes the fiftieth and refuses the one after it', () => {
    expect(remembered(many(49), 'Use tabs', 'new', 1).ok).toBe(true)
    expect(remembered(many(50), 'Use tabs', 'new', 1)).toEqual({ ok: false, why: 'full' })
  })

  it('gives the first reason that is true: long, then secret, then known, then full', () => {
    const full = [...many(49), memory('s', 'password=x')]

    expect(remembered(full, `password=${'x'.repeat(300)}`, 'new', 1)).toEqual({ ok: false, why: 'long' })
    expect(remembered(full, 'password=x', 'new', 1)).toEqual({ ok: false, why: 'secret' })
    expect(remembered(full, 'NOTE m3', 'new', 1)).toEqual({ ok: false, why: 'known' })
  })

  it('does not change the list it was given', () => {
    const from = [memory('a')]

    remembered(from, 'Use tabs', 'b', 1)

    expect(from).toEqual([memory('a')])
  })
})

describe('what looks like a secret', () => {
  it.each([
    ['an sk- key', [`sk-${'a'.repeat(16)}`, `my key sk-${'aB3-_'.repeat(4)} here`], [`sk-${'a'.repeat(15)}`, 'Call branches task-something-long-enough']],
    ['a GitHub token', ['ghp_', 'gho_', 'ghs_', 'ghu_', 'ghr_'].map(p => p + 'aB3x'.repeat(5)), [`ghp_${'a'.repeat(19)}`, `ghx_${'a'.repeat(20)}`]],
    ['a fine-grained GitHub token', [`github_pat_${'aB_3'.repeat(5)}`], [`github_pat_${'a'.repeat(19)}`]],
    ['an AWS key id', [`AKIA${'A1'.repeat(8)}`, `id AKIA${'A1'.repeat(8)}, ok`], [`AKIA${'A1'.repeat(7)}`, `AKIA${'A1'.repeat(8)}B`, `AKIA${'A1'.repeat(8)}b`, `AKIA${'a1'.repeat(8)}`]],
    ['a private key', [PEM('PRIVATE KEY'), `${PEM('RSA PRIVATE KEY')} abc`], [PEM('PUBLIC KEY'), 'a PRIVATE KEY----- alone']],
  ])('finds %s, and only a whole one', (_, secrets, others) => {
    expect(secretsAmong(secrets)).toEqual(secrets)
    expect(secretsAmong(others)).toEqual([])
  })

  it('finds each of the words with its value, in any case', () => {
    const texts = ['password', 'passwd', 'api key', 'api_key', 'apikey', 'secret', 'token', 'PASSWORD', 'Api Key'].flatMap(w => [`${w}:hunter2`, `${w}=hunter2`, `${w}  =hunter2`, `the ${w} is hunter2`])

    expect(secretsAmong(texts)).toEqual(texts)
  })

  it('finds a word after a sign or a digit, but not after a letter', () => {
    expect(secretsAmong(['db_password=x', '(token:x)', '2secret=x'])).toEqual(['db_password=x', '(token:x)', '2secret=x'])
    expect(secretsAmong(['password: hunter2', 'api key = x', '{"token": "x"}'])).toEqual(['password: hunter2', 'api key = x', '{"token": "x"}'])
    expect(secretsAmong(['mypassword=x', 'Xtoken:x', 'myapikey=x'])).toEqual([])
  })

  it('reads a very long text in no time', () => {
    const began = performance.now()
    expect(looksSecret('-----BEGIN '.repeat(40_000))).toBe(false)
    expect(performance.now() - began).toBeLessThan(1_000)
  })

  it('needs a value after the word', () => {
    expect(secretsAmong(['password', 'password:', 'token=', 'token =  ', 'the secret is '])).toEqual([])
  })

  it('leaves plain sentences alone', () => {
    expect(secretsAmong(['the token budget is 4000', 'never log a password', 'tokens: 4000', 'use tabs', ''])).toEqual([])
  })
})

describe('finding and forgetting', () => {
  const all = [memory('a', 'Use tabs in Python'), memory('b', 'Run lint first'), memory('c', 'Python tests use pytest')]

  it('finds those that hold every word, in any case, in their order', () => {
    expect(matching(all, 'python USE').map(m => m.id)).toEqual(['a', 'c'])
    expect(matching(all, 'python tabs').map(m => m.id)).toEqual(['a'])
    expect(matching(all, 'python lint')).toEqual([])
  })

  it('finds a word also where a comma or a quote stands beside it', () => {
    const one: Memory[] = [{ id: 'a', text: 'Use "tabs", not spaces.', at: 1 }]
    expect(matching(one, 'tabs spaces')).toEqual(one)
  })

  it('finds a word inside a longer one, one that ends in signs, and one with an accent', () => {
    const three: Memory[] = [{ id: 'a', text: 'Write it in C++', at: 1 }, { id: 'b', text: 'Use tabs', at: 2 }, { id: 'c', text: 'Meet at the café', at: 3 }]
    expect(matching(three, 'c++').map(m => m.id)).toEqual(['a'])
    expect(matching(three, 'tab').map(m => m.id)).toEqual(['b'])
    expect(matching(three, 'café').map(m => m.id)).toEqual(['c'])
  })

  it('looks through a word with a very long gap behind it in no time', () => {
    const start = performance.now()
    expect(looksSecret(`token${' '.repeat(200_000)}`)).toBe(false)
    expect(looksSecret(`token"${' '.repeat(200_000)}x`)).toBe(false)
    expect(performance.now() - start).toBeLessThan(1_000)
  })

  it('passes over extra spaces, and finds none without a word', () => {
    expect(matching(all, '  lint   first ').map(m => m.id)).toEqual(['b'])
    expect(matching(all, '')).toEqual([])
    expect(matching(all, '   ')).toEqual([])
  })

  it('leaves out the memories with those ids', () => {
    expect(without(all, ['c', 'a', 'gone'])).toEqual([memory('b', 'Run lint first')])
    expect(without(all, [])).toEqual(all)
  })
})

describe('reading what was saved', () => {
  it('reads each memory with only its own three fields', () => {
    expect(readMemories([{ id: 'a', text: 'Use tabs', at: 5, extra: true }])).toStrictEqual([{ id: 'a', text: 'Use tabs', at: 5 }])
  })

  it('gives nothing for what is not a list', () => {
    for (const value of [null, undefined, {}, 'text', 5, { 0: memory('a'), length: 1 }]) expect({ value, read: readMemories(value) }).toEqual({ value, read: [] })
  })

  it('leaves out entries that are not a memory', () => {
    const bad = [null, 'text', 5, [], {}, { id: '', text: 'x', at: 1 }, { id: 1, text: 'x', at: 1 }, { id: 'x', text: '', at: 1 }, { id: 'x', at: 1 }, { id: 'x', text: 'x' }, { id: 'x', text: 'x', at: '1' }, { id: 'x', text: 'x', at: Number.NaN }, { id: 'x', text: 'x', at: Number.POSITIVE_INFINITY }]

    expect(readMemories([memory('a'), ...bad, memory('b')])).toEqual([memory('a'), memory('b')])
  })

  it('keeps the first of two with the same id', () => {
    expect(readMemories([memory('a', 'first'), memory('b'), memory('a', 'second')])).toEqual([memory('a', 'first'), memory('b')])
  })

  it('keeps the last 50', () => {
    const read = readMemories(many(53))

    expect(read).toHaveLength(50)
    expect([read[0]?.id, read.at(-1)?.id]).toEqual(['m3', 'm52'])
  })
})

describe('words that look like a password or key', () => {
  it.each([
    'the database password for staging is hunter2', 'api-key: abc12345', 'DB_PASS=letmein99', 'pay with sk_live_abcdefgh12345678', 'the database is postgres://me:pw@host/db',
    'post with xoxb-1234567890-abcdef', 'AWS secret access key: abcdEFGH1234', 'passphrase: correct horse',
  ])('refuses "%s"', words => {
    expect(looksSecret(words)).toBe(true)
  })

  it.each(['the password field is required', 'the token limit is 4096', 'passwords are kept in the keychain', 'press the space key to pause', 'docs are at https://example.com/a:b', 'the secret to good tea is patience'])('keeps "%s"', words => {
    expect(looksSecret(words)).toBe(false)
  })
})
