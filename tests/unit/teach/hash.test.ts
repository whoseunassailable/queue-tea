import { expect, test } from 'claude-code/testing'

import { canonical, recordHash } from '../../../hooks/features/teach/domain/services/canonical'
import { sha256, utf8 } from '../../../hooks/features/teach/domain/services/sha256'
import { must, SEALED_BASELINE, SEALED_LESSON, SEALED_RECEIPT, without } from './fixtures'

const hex = (bytes: Uint8Array): string => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
const hashOf = (text: string): string => sha256(utf8(text))

// SHA-256. The expected digests come from FIPS 180-4's examples and from node:crypto.

test('sha256 of nothing is the published empty digest', () => {
  expect(hashOf('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
})

test('sha256 of "abc" is the published one-block digest', () => {
  expect(hashOf('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

test('sha256 of the 56-byte NIST message is the published two-block digest', () => {
  expect(hashOf('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1')
})

test('sha256 is right on both sides of the padding boundary: 55 bytes fit one block, 56 need two', () => {
  expect(hashOf('a'.repeat(55))).toBe('9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318')
  expect(hashOf('a'.repeat(56))).toBe('b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a')
})

test('sha256 is right for exactly one full block and for many blocks', () => {
  expect(hashOf('a'.repeat(64))).toBe('ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb')
  expect(hashOf('a'.repeat(1000))).toBe('41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3')
})

test('sha256 hashes a four-byte character by its UTF-8 bytes', () => {
  expect(hashOf('🍵')).toBe('c71290e28f2018be2dbbec1d94d6cd6b0ac9057f9e4916ea4c753345476329cd')
})

test('utf8 writes one, two, three and four bytes per character', () => {
  expect(hex(utf8('a'))).toBe('61')
  expect(hex(utf8('é'))).toBe('c3a9')
  expect(hex(utf8('€'))).toBe('e282ac')
  expect(hex(utf8('🍵'))).toBe('f09f8db5')
  expect(hex(utf8(''))).toBe('')
})

// Canonical JSON

test('canonical sorts keys at every level and writes no whitespace', () => {
  expect(must(canonical({ b: 'é', a: [2, { d: 1, c: null }] }))).toBe('{"a":[2,{"c":null,"d":1}],"b":"é"}')
})

test('the canonical example hashes to the digest node:crypto gives', () => {
  expect(hashOf(must(canonical({ b: 'é', a: [2, { d: 1, c: null }] })))).toBe('a8b519b0e9ff2791497553d552f1d29b3ab214d64d4f0bc64d22f54488a9c803')
})

test('the same value with its keys in another order has the same canonical text', () => {
  expect(canonical({ a: [2, { c: null, d: 1 }], b: 'é' })).toEqual(canonical({ b: 'é', a: [2, { d: 1, c: null }] }))
})

test('array order is kept, since it carries meaning', () => {
  expect(must(canonical([3, 1, 2]))).toBe('[3,1,2]')
})

test('canonical keeps a valid emoji and an object with no prototype', () => {
  const bare = Object.assign(Object.create(null) as object, { tea: '🍵' })

  expect(must(canonical(bare))).toBe('{"tea":"🍵"}')
})

const nest = (levels: number): unknown => (levels === 0 ? 0 : [nest(levels - 1)])

const NOT_JSON: [string, unknown, string][] = [
  ['NaN', { a: [1, NaN] }, '$.a[1]'],
  ['Infinity', { score: Infinity }, '$.score'],
  ['-Infinity', [-Infinity], '$[0]'],
  ['undefined at the top', undefined, '$'],
  ['undefined in an object', { a: undefined }, '$.a'],
  ['a Date', { when: new Date(0) }, '$.when'],
  ['a function', { f: () => 1 }, '$.f'],
  ['a sparse array hole', [1, , 3], '$[1]'],
  ['a lone high surrogate', { s: 'x\uD800' }, '$.s'],
  ['a lone low surrogate', ['\uDC00y'], '$[0]'],
  ['a lone surrogate in a key', { 'k\uD800': 1 }, '$.k\uD800'],
  ['a bigint', { n: 1n }, '$.n'],
  ['nesting deeper than 32', nest(33), `$${'[0]'.repeat(33)}`],
]

for (const [what, value, path] of NOT_JSON) {
  test(`canonical refuses ${what} as not JSON, at ${JSON.stringify(path)}`, () => {
    expect(canonical(value)).toEqual({ ok: false, error: { code: 'not_json', path } })
  })
}

test('nesting 32 deep is still JSON', () => {
  expect(canonical(nest(32)).ok).toBe(true)
})

// Record hashes

test('the same record gives the same hash every time, and the hash a sealed record carries', () => {
  expect(recordHash(SEALED_LESSON)).toEqual({ ok: true, value: SEALED_LESSON.hash })
  expect(recordHash(JSON.parse(JSON.stringify(SEALED_LESSON)) as object)).toEqual({ ok: true, value: SEALED_LESSON.hash })
})

test('a record with its keys in another order has the same hash', () => {
  const reversed = Object.fromEntries(Object.entries(SEALED_RECEIPT).reverse())

  expect(must(recordHash(reversed))).toBe(SEALED_RECEIPT.hash)
})

test('a different id, created time, state or hash leaves the content hash unchanged', () => {
  const moved = { ...SEALED_LESSON, id: 'lesson-9', created: '2027-01-01T00:00:00.000Z', state: 'eligible', hash: 'sha256:0' }

  expect(must(recordHash(moved))).toBe(SEALED_LESSON.hash)
  expect(must(recordHash(without(SEALED_LESSON, 'state')))).toBe(SEALED_LESSON.hash)
})

test('changing one character of the content changes the hash', () => {
  const edited = { ...SEALED_LESSON, text: SEALED_LESSON.text.replace('Run', 'run') }

  expect(must(recordHash(edited)) === SEALED_LESSON.hash).toBe(false)
})

test('changing the provenance changes the hash', () => {
  expect(must(recordHash({ ...SEALED_LESSON, provenance: 'synthetic' })) === SEALED_LESSON.hash).toBe(false)
})

test("changing the order of a profile's lessons changes the hash", () => {
  const a = `sha256:${'a'.repeat(64)}`
  const b = `sha256:${'b'.repeat(64)}`

  expect(must(recordHash({ ...SEALED_BASELINE, lessons: [a, b] })) === must(recordHash({ ...SEALED_BASELINE, lessons: [b, a] }))).toBe(false)
})

test('a record hash is "sha256:" and 64 lowercase hex digits', () => {
  expect(must(recordHash(SEALED_LESSON))).toMatch(/^sha256:[0-9a-f]{64}$/)
})

test('a record that is not JSON has no hash', () => {
  expect(recordHash({ ...SEALED_LESSON, text: '\uDFFF' })).toEqual({ ok: false, error: { code: 'not_json', path: '$.text' } })
})
