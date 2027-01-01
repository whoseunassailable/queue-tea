import { describe, expect, it } from 'vitest'

import { itemsOf, memberOf, parsed, rootOf, withItem, withMember, withoutItem } from './json_places'

const at = (text: string, key: string) => memberOf(text, rootOf(text), key)!
const words = (text: string, { start, end }: { start: number; end: number }) => text.slice(start, end)

describe('where things stand in a JSON text', () => {
  it('finds a member past strings that hold brackets, quotes and commas', () => {
    const text = '{ "a": "}],\\"{", "b" : [1, "]", {"c": []}] }'
    expect(words(text, at(text, 'b'))).toBe('[1, "]", {"c": []}]')
    expect(itemsOf(text, at(text, 'b')).map(one => words(text, one))).toEqual(['1', '"]"', '{"c": []}'])
  })

  it('takes the last of two with one name, as reading it does, and only the top ones', () => {
    const text = '{"in":{"a":0},"a":1,"\\u0061":2}'
    expect(words(text, at(text, 'a'))).toBe('2')
    expect((parsed(text) as { a: number }).a).toBe(2)
    expect(memberOf(text, rootOf(text), 'c')).toBeNull()
  })

  it('knows an empty list, and a text behind a byte order mark', () => {
    const text = '\uFEFF{"a": [ ]}'
    expect(itemsOf(text, at(text, 'a'))).toEqual([])
    expect(parsed(text)).toEqual({ a: [] })
  })
})

describe('changing one part', () => {
  const LIST = '{\n  "a": [\n    1.0,\n    2\n  ]\n}'

  it('puts an item first, between and last, laid out like the others', () => {
    expect([0, 1, 2].map(index => withItem(LIST, at(LIST, 'a'), index, { b: 3 }))).toEqual([
      '{\n  "a": [\n    {\n      "b": 3\n    },\n    1.0,\n    2\n  ]\n}',
      '{\n  "a": [\n    1.0,\n    {\n      "b": 3\n    },\n    2\n  ]\n}',
      '{\n  "a": [\n    1.0,\n    2,\n    {\n      "b": 3\n    }\n  ]\n}',
    ])
  })

  it('takes one away wherever it is, and leaves an empty list behind the last', () => {
    expect([0, 1].map(index => withoutItem(LIST, at(LIST, 'a'), index))).toEqual(['{\n  "a": [\n    2\n  ]\n}', '{\n  "a": [\n    1.0\n  ]\n}'])
    const one = '{"a":[1]}'
    expect(withoutItem(one, at(one, 'a'), 0)).toBe('{"a":[]}')
  })

  it('fills an empty list, with the file’s own line breaks', () => {
    const text = '{\r\n\t"a": []\r\n}'
    expect(withItem(text, at(text, 'a'), 0, 1)).toBe('{\r\n\t"a": [\r\n\t\t1\r\n\t]\r\n}')
  })

  it('adds a member that wasn’t there, and keeps one line as one line', () => {
    expect(withMember('{\n "a": 1\n}', rootOf('{\n "a": 1\n}'), 'b', [])).toBe('{\n "a": 1,\n "b": []\n}')
    expect(withMember('{"a":1}', rootOf('{"a":1}'), 'b', 2)).toBe('{"a":1,"b":2}')
    expect(withMember('{}', rootOf('{}'), 'b', 2)).toBe('{"b":2}')
  })

  it('writes dollar signs and line breaks in a value as they are', () => {
    const text = '{\n "a": 1\n}'
    expect(parsed(withMember(text, rootOf(text), 'a', "$& $' \n"))).toEqual({ a: "$& $' \n" })
  })
})
