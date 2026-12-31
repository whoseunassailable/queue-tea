import { describe, expect, it } from 'vitest'

import { byteRowsOf, BYTES_PER_ROW, sizeText } from './bytes'

const zeros = (length: number) => new Uint8Array(length)

describe('a file as rows of bytes', () => {
  it('has sixteen bytes in a row', () => {
    expect(BYTES_PER_ROW).toBe(16)
  })

  it('gives a short file as one short row', () => {
    expect(byteRowsOf(new Uint8Array([0x48, 0x69]))).toEqual([{ offset: '00000000', hex: ['48', '69'], text: 'Hi' }])
  })

  it('gives as many rows as are asked for, however many', () => {
    expect(byteRowsOf(zeros(16 * 1_000), 0, 800)).toHaveLength(800)
  })

  it('gives an empty file no rows', () => {
    expect(byteRowsOf(zeros(0))).toEqual([])
  })

  it('writes each byte as two lowercase hex digits', () => {
    expect(byteRowsOf(new Uint8Array([0x00, 0x0a, 0xab, 0xff]))[0]?.hex).toEqual(['00', '0a', 'ab', 'ff'])
  })

  it('shows 0x20 to 0x7e as themselves and every other byte as a dot', () => {
    expect(byteRowsOf(new Uint8Array([0x1f, 0x20, 0x41, 0x7e, 0x7f, 0x80, 0xe9, 0xff, 0x0a]))[0]?.text).toBe('. A~.....')
  })

  it('starts the seventeenth byte on a new row, which may be shorter', () => {
    const rows = byteRowsOf(new Uint8Array([...'ABCDEFGHIJKLMNOPQ'].map(c => c.charCodeAt(0))))

    expect(rows.map(r => r.text)).toEqual(['ABCDEFGHIJKLMNOP', 'Q'])
    expect(rows.map(r => r.offset)).toEqual(['00000000', '00000010'])
    expect(rows.map(r => r.hex.length)).toEqual([16, 1])
  })

  it('adds no empty row after a full one', () => {
    expect(byteRowsOf(zeros(32)).map(r => r.offset)).toEqual(['00000000', '00000010'])
  })

  it("writes a row's place in lowercase hex", () => {
    expect(byteRowsOf(zeros(16 * 172), 171).map(r => r.offset)).toEqual(['00000ab0'])
  })

  it('starts at the row asked for and gives at most the rows asked for', () => {
    expect(byteRowsOf(zeros(160), 2, 3).map(r => r.offset)).toEqual(['00000020', '00000030', '00000040'])
  })

  it('gives fewer rows when the file ends first', () => {
    expect(byteRowsOf(zeros(40), 1, 10).map(r => r.hex.length)).toEqual([16, 8])
  })

  it('gives 256 rows when no number is given', () => {
    const rows = byteRowsOf(zeros(16 * 300))

    expect(rows).toHaveLength(256)
    expect(rows.at(-1)?.offset).toBe('00000ff0')
  })

  it('counts a row number below 0 as 0', () => {
    expect(byteRowsOf(zeros(48), -5, 2).map(r => r.offset)).toEqual(['00000000', '00000010'])
  })

  it('gives nothing past the end', () => {
    expect(byteRowsOf(zeros(16), 1)).toEqual([])
    expect(byteRowsOf(zeros(16), 99)).toEqual([])
  })

  it('reads only its own part of a larger buffer', () => {
    const part = new Uint8Array([0x41, 0x42, 0x43, 0x44]).subarray(1, 3)

    expect(byteRowsOf(part)).toEqual([{ offset: '00000000', hex: ['42', '43'], text: 'BC' }])
  })
})

describe('a size in words', () => {
  const sizes = (of: Record<string, number[]>) => Object.entries(of).flatMap(([text, all]) => all.map(bytes => ({ bytes, text })))
  const read = (of: { bytes: number }[]) => of.map(({ bytes }) => ({ bytes, text: sizeText(bytes) }))

  it.each<[string, Record<string, number[]>]>([
    ['counts bytes below 1024, with one byte on its own', { '0 bytes': [0], '1 byte': [1], '2 bytes': [2], '1023 bytes': [1023] }],
    ['moves up a unit at each 1024', { '1 KB': [1024], '1 MB': [1_048_576], '1 GB': [1_073_741_824] }],
    // 1126 / 1024 = 1.0996, 10_137 / 1024 = 9.899
    ['has one decimal below 10', { '1.1 KB': [1126], '1.5 KB': [1536], '9.9 KB': [10_137], '1.5 MB': [1_572_864], '2.5 GB': [2_684_354_560] }],
    // 1065 / 1024 = 1.04, 10_200 / 1024 = 9.96
    ['never ends in .0', { '1 KB': [1065], '2 KB': [2048], '10 KB': [10_200], '3 MB': [3_145_728] }],
    // 10_700 / 1024 = 10.45, 10_800 / 1024 = 10.55, 1_048_000 / 1024 = 1023.44
    ['has no decimal from 10 up, rounded to nearest', { '10 KB': [10_240, 10_700], '11 KB': [10_800], '1023 KB': [1_047_552, 1_048_000] }],
    ['shows what rounds to 1024 as 1 of the next unit', { '1 MB': [1_048_575], '1 GB': [1_073_741_823] }],
    ['stays at GB, the largest', { '1024 GB': [1_099_511_627_776], '2048 GB': [2_199_023_255_552] }],
    ['is 0 bytes for a negative number or one that is not finite', { '0 bytes': [-1, -5000, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY] }],
  ])('%s', (_, of) => {
    const expected = sizes(of)

    expect(read(expected)).toEqual(expected)
  })
})
