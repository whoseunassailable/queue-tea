import { describe, expect, it } from 'vitest'

import { cellAt, heard, NO_OUTPUTS, withOutputs } from './run_outputs'
import type { KernelPiece, Outputs } from './run_outputs'

type Fields = Record<string, unknown>

const out = (text: string): KernelPiece => ({ kind: 'stream', name: 'stdout', text })
const err = (text: string): KernelPiece => ({ kind: 'stream', name: 'stderr', text })
const display = (data: Fields, id: string | null = null): KernelPiece => ({ kind: 'display', data, metadata: {}, id })
const update = (data: Fields, id: string, metadata: Fields = {}): KernelPiece => ({ kind: 'update', data, metadata, id })
const result = (data: Fields, count: number): KernelPiece => ({ kind: 'result', data, metadata: {}, count })
const error: KernelPiece = { kind: 'error', name: 'ValueError', value: 'bad', traceback: ['line 1', 'line 2'] }
const clear = (wait: boolean): KernelPiece => ({ kind: 'clear', wait })

const stream = (name: 'stdout' | 'stderr', ...text: string[]): Fields => ({ output_type: 'stream', name, text })
const shown = (data: Fields, metadata: Fields = {}): Fields => ({ output_type: 'display_data', data, metadata })

const after = (...pieces: KernelPiece[]): Outputs => pieces.reduce((from, piece) => heard(from, piece), NO_OUTPUTS)
/** The lines of the one stream these pieces of stdout make together. */
const linesOf = (...texts: string[]): unknown => {
  const { list } = after(...texts.map(out))
  if (list.length !== 1) throw new Error(`There are ${list.length} outputs, not one`)
  return list[0]?.text
}

const deepFrozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(deepFrozen)
  return value
}

const code = (over: Fields = {}): Fields => ({ cell_type: 'code', execution_count: null, metadata: {}, outputs: [], source: [], ...over })
const markdown = (over: Fields = {}): Fields => ({ cell_type: 'markdown', metadata: {}, source: [], ...over })
const file = (cells: unknown, over: Fields = {}): Fields => ({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5, ...over })
/** The file as Jupyter writes it: one space for each level and a line break at the end. */
const written = (value: Fields, indent = 1) => `${JSON.stringify(value, null, indent)}\n`

const NO_NOTEBOOKS = ['', 'print(1)', '{"cells": [', 'null', '5', '[]', '{}', '{"nbformat":4,"cells":{}}']

describe('printed text', () => {
  it('starts with no outputs', () => {
    expect(NO_OUTPUTS).toEqual({ list: [], ids: [], isClearing: false })
  })

  it('is a new stream, as lines that keep their line breaks', () => {
    expect(after(out('a\n\nb'))).toEqual({ list: [stream('stdout', 'a\n', '\n', 'b')], ids: [null], isClearing: false })
    expect(after(err('a\n'))).toEqual({ list: [stream('stderr', 'a\n')], ids: [null], isClearing: false })
  })

  it('joins the last output when that is a stream of the same name, in the middle of a line too', () => {
    expect(after(out('a\nb'), out('c\n'), out('d'))).toEqual({ list: [stream('stdout', 'a\n', 'bc\n', 'd')], ids: [null], isClearing: false })
  })

  it('is a new output after a stream of the other name, or after anything else', () => {
    expect(after(out('a'), err('b'), out('c'))).toEqual({ list: [stream('stdout', 'a'), stream('stderr', 'b'), stream('stdout', 'c')], ids: [null, null, null], isClearing: false })
    expect(after(out('a'), display({ x: 1 }), out('b')).list).toEqual([stream('stdout', 'a'), shown({ x: 1 }), stream('stdout', 'b')])
  })

  it('changes nothing when it is empty', () => {
    expect(after(out(''))).toEqual(NO_OUTPUTS)
    expect(after(out('a\r'), out(''))).toEqual(after(out('a\r')))
    expect(after(out('a'), err(''))).toEqual(after(out('a')))
  })

  it('takes a very long line in no time', () => {
    const long = 'x'.repeat(200_000)
    const began = performance.now()
    expect(after(out(long), out(`${long}\rend`)).list).toEqual([{ output_type: 'stream', name: 'stdout', text: ['end'] }])
    expect(performance.now() - began).toBeLessThan(1_000)
  })
})

describe('a carriage return in printed text', () => {
  it.each<[string, string[], string[]]>([
    ['is a line break together with the \\n after it', ['a\r\nb\r\n'], ['a\n', 'b\n']],
    ['starts its line again, all of it', ['a long line\rb'], ['b']],
    ['leaves the lines before and after it', ['a\nb\rc\nd'], ['a\n', 'c\n', 'd']],
    ['starts its line again each time', ['1\r2\r3\n'], ['3\n']],
    ['also takes what earlier pieces wrote on that line', ['a\nb', 'c\rd'], ['a\n', 'd']],
    ['is kept at the very end', ['a\nb\r'], ['a\n', 'b\r']],
    ['starts the line again once more text joins', ['a\nb\r', 'c'], ['a\n', 'c']],
    ['is a line break when the text that joins begins with \\n', ['a\r', '\nb'], ['a\n', 'b']],
    ['counts as one when several come in a row', ['abc\r', '\r\nd\r\re'], ['abc\n', 'e']],
    ['goes away under the next one', ['10%\r', '20%\r'], ['20%\r']],
    ['leaves only the last line of a progress bar', ['10%\r', '20%\r', 'done\n'], ['done\n']],
  ])('%s', (_, texts, lines) => {
    expect(linesOf(...texts)).toEqual(lines)
  })
})

describe('displays, results and errors', () => {
  it('is a display with its id beside it, or null', () => {
    expect(after({ kind: 'display', data: { 'text/plain': 'a' }, metadata: { width: 5 }, id: 'd1' }, display({ 'text/plain': 'b' }))).toEqual({
      list: [shown({ 'text/plain': 'a' }, { width: 5 }), shown({ 'text/plain': 'b' })],
      ids: ['d1', null],
      isClearing: false,
    })
  })

  it('is a result with its count', () => {
    expect(after({ kind: 'result', data: { 'text/plain': '2' }, metadata: { m: 1 }, count: 7 })).toEqual({
      list: [{ output_type: 'execute_result', data: { 'text/plain': '2' }, metadata: { m: 1 }, execution_count: 7 }],
      ids: [null],
      isClearing: false,
    })
  })

  it('is an error the way the file names its parts', () => {
    expect(after(out('a'), error)).toEqual({
      list: [stream('stdout', 'a'), { output_type: 'error', ename: 'ValueError', evalue: 'bad', traceback: ['line 1', 'line 2'] }],
      ids: [null, null],
      isClearing: false,
    })
  })
})

describe('an update of a display', () => {
  it('gives every output with that id the new data and metadata, where it is', () => {
    expect(after(display({ x: 1 }, 'd1'), out('a'), display({ x: 2 }, 'd2'), display({ x: 3 }, 'd1'), update({ y: 9 }, 'd1', { width: 5 }))).toEqual({
      list: [shown({ y: 9 }, { width: 5 }), stream('stdout', 'a'), shown({ x: 2 }), shown({ y: 9 }, { width: 5 })],
      ids: ['d1', null, 'd2', 'd1'],
      isClearing: false,
    })
  })

  it('changes nothing when no output has that id', () => {
    const from = after(display({ x: 1 }, 'd1'), display({ x: 2 }))

    expect(heard(from, update({ y: 9 }, 'd2'))).toEqual(from)
    expect(after(update({ y: 9 }, 'd1'))).toEqual(NO_OUTPUTS)
  })
})

describe('clearing the outputs', () => {
  it('takes them away at once without wait, also when a clear was waiting', () => {
    expect(after(display({ x: 1 }, 'd1'), out('a'), clear(false))).toEqual(NO_OUTPUTS)
    expect(after(out('a'), clear(true), clear(false))).toEqual(NO_OUTPUTS)
  })

  it('leaves them until something new comes with wait', () => {
    expect(after(display({ x: 1 }, 'd1'), out('a'), clear(true))).toEqual({ list: [shown({ x: 1 }), stream('stdout', 'a')], ids: ['d1', null], isClearing: true })
  })

  it.each<[string, KernelPiece, Fields, string | null]>([
    ['a stream', out('new'), stream('stdout', 'new'), null],
    ['a display', display({ x: 2 }, 'd2'), shown({ x: 2 }), 'd2'],
    ['a result', result({ x: 2 }, 3), { output_type: 'execute_result', data: { x: 2 }, metadata: {}, execution_count: 3 }, null],
    ['an error', error, { output_type: 'error', ename: 'ValueError', evalue: 'bad', traceback: ['line 1', 'line 2'] }, null],
  ])('takes them away when %s comes, which is then the first one', (_, piece, output, id) => {
    expect(after(display({ x: 1 }, 'd1'), out('old\r'), clear(true), piece)).toEqual({ list: [output], ids: [id], isClearing: false })
  })

  it('happens once: what comes after the first new output stays with it', () => {
    expect(after(out('old'), clear(true), out('a'), out('b'), display({ x: 1 })).list).toEqual([stream('stdout', 'ab'), shown({ x: 1 })])
  })

  it('goes on waiting through an update and through empty text', () => {
    expect(after(display({ x: 1 }, 'd1'), clear(true), update({ x: 2 }, 'd1'), out(''))).toEqual({ list: [shown({ x: 2 })], ids: ['d1'], isClearing: true })
  })
})

describe('the outputs handed in', () => {
  it('are never changed in place, nor is the piece', () => {
    const froms = [after(display({ x: 1 }, 'd1'), out('a\nb\r')), after(display({ x: 1 }, 'd1'), out('a'), clear(true)), NO_OUTPUTS]
    const pieces = [out('c\n'), err('c'), out(''), display({ x: 2 }, 'd2'), result({ x: 2 }, 1), update({ x: 2 }, 'd1'), error, clear(true), clear(false)]
    for (const start of froms) {
      for (const now of pieces) {
        const from = deepFrozen(structuredClone(start))
        const piece = deepFrozen(structuredClone(now))

        heard(from, piece)

        expect({ from, piece }).toEqual({ from: start, piece: now })
      }
    }
    for (const now of pieces) heard(NO_OUTPUTS, now)

    expect(NO_OUTPUTS).toEqual({ list: [], ids: [], isClearing: false })
  })
})

describe('the cell a run belongs to', () => {
  it('is the one with its id, wherever it is and whatever it says now', () => {
    const text = written(file([markdown({ id: 'm' }), code({ id: 'x', source: ['a'] }), code({ id: 'y', source: ['changed'] })]))

    expect(cellAt(text, { id: 'y', index: 1, source: 'a' })).toBe(2)
  })

  it('is none when no code cell has its id, even when the place and the source fit', () => {
    const text = written(file([code({ id: 'x', source: ['a'] }), markdown({ id: 'm', source: ['a'] }), code({ source: ['b'] })]))

    expect(cellAt(text, { id: 'gone', index: 0, source: 'a' })).toBeNull()
    expect(cellAt(text, { id: 'm', index: 1, source: 'a' })).toBeNull()
    expect(cellAt(text, { id: '', index: 2, source: 'b' })).toBeNull()
  })

  it('is the one at its place without an id, when that still says the same, even when others do too', () => {
    const text = written(file([code({ source: ['a'] }), code({ source: ['a'] }), code({ source: ['a'] })]))

    expect(cellAt(text, { id: null, index: 1, source: 'a' })).toBe(1)
  })

  it('is the only code cell with that source when its place says something else or is gone', () => {
    const text = written(file([code({ source: ['new'] }), markdown({ source: ['a'] }), code({ source: ['a'] })]))

    expect([0, 1, 9].map(index => cellAt(text, { id: null, index, source: 'a' }))).toEqual([2, 2, 2])
  })

  it('is none without an id when no code cell says that, or more than one does', () => {
    const text = written(file([code({ source: ['new'] }), code({ source: ['a'] }), code({ source: ['a'] }), markdown({ source: ['b'] })]))

    expect(cellAt(text, { id: null, index: 0, source: 'a' })).toBeNull()
    expect(cellAt(text, { id: null, index: 3, source: 'b' })).toBeNull()
    expect(cellAt(text, { id: null, index: 0, source: 'ne' })).toBeNull()
  })

  it('has its source as text or as lines', () => {
    const text = written(file([code({ source: 'a\nb' }), code({ source: ['c\n', 'd'] }), code({ source: [] })]))

    expect(['a\nb', 'c\nd', ''].map((source, index) => cellAt(text, { id: null, index, source }))).toEqual([0, 1, 2])
    expect(['a\nb', 'c\nd', ''].map(source => cellAt(text, { id: null, index: 9, source }))).toEqual([0, 1, 2])
  })

  it('is none in text that is no notebook', () => {
    for (const text of NO_NOTEBOOKS) {
      expect([text, cellAt(text, { id: 'x', index: 0, source: '' }), cellAt(text, { id: null, index: 0, source: '' })]).toEqual([text, null, null])
    }
  })
})

describe('writing the outputs into the file', () => {
  const list = [stream('stdout', 'hi\n'), shown({ 'text/plain': 'a' }, { width: 5 })]

  it('gives the cell the new outputs and count, and leaves everything else in its order', () => {
    const before = { strange: 1, outputs: [stream('stdout', 'old')], source: 'a', execution_count: 2, cell_type: 'code', id: 'x', metadata: { tags: ['t'] } }
    const other = code({ execution_count: 5, outputs: [stream('stderr', 'mine')] })
    const more = { extra: { deep: [1, null] } }

    expect(withOutputs(written(file([other, before, markdown()], more)), 1, list, 3)).toBe(written(file([other, { ...before, outputs: list, execution_count: 3 }, markdown()], more)))
  })

  it('can take the outputs and the count away', () => {
    const text = written(file([code({ execution_count: 2, outputs: list })]))

    expect(withOutputs(text, 0, [], null)).toBe(written(file([code()])))
  })

  it('keeps the spaces before the first key', () => {
    for (const indent of [1, 2, 4]) expect(withOutputs(written(file([code()]), indent), 0, list, 1)).toBe(written(file([code({ outputs: list, execution_count: 1 })]), indent))
  })

  it('finds those spaces in a file with Windows line breaks too, and keeps the breaks', () => {
    const text = written(file([code()]), 2).replaceAll('\n', '\r\n')

    expect(withOutputs(text, 0, list, 1)).toBe(written(file([code({ outputs: list, execution_count: 1 })]), 2).replaceAll('\n', '\r\n'))
  })

  it('keeps a file on one line on that line, and stays JSON when only a part of it has lines', () => {
    const now = file([code({ outputs: list, execution_count: 1 })])

    expect(withOutputs(JSON.stringify(file([code()])), 0, list, 1)).toBe(JSON.stringify(now))
    expect(JSON.parse(withOutputs(JSON.stringify(file([code()])).replace('{"cell_type"', '{\n    "cell_type"'), 0, list, 1))).toEqual(now)
  })

  it('ends with a line break only when the file did', () => {
    const text = written(file([code()]))

    expect(withOutputs(text, 0, list, 1).endsWith('}\n')).toBe(true)
    expect(withOutputs(text.trimEnd(), 0, list, 1).endsWith('}')).toBe(true)
  })

  it('gives the text back as it was for a cell that does not exist or is no code cell', () => {
    const text = JSON.stringify(file([code(), markdown(), { cell_type: 'raw', metadata: {}, source: [] }, code()])).replace(',', ' ,  ')

    expect([-1, 1, 2, 4].map(index => withOutputs(text, index, list, 1))).toEqual(Array(4).fill(text))
  })

  it('gives the text back as it was when it is no notebook', () => {
    expect(NO_NOTEBOOKS.map(text => withOutputs(text, 0, list, 1))).toEqual(NO_NOTEBOOKS)
  })

  it('never changes the list it is given', () => {
    const given = deepFrozen(structuredClone(list))

    withOutputs(written(file([code()])), 0, given, 1)

    expect(given).toEqual(list)
  })
})

describe('a notebook that another program wrote', () => {
  const fileWith = (cells: unknown[]): string => JSON.stringify({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5 })

  it('is searched by the cell’s own id, not by an id in its metadata', () => {
    const text = fileWith([
      { cell_type: 'code', id: 'b', source: 'one', metadata: { id: 'a' }, outputs: [], execution_count: null },
      { cell_type: 'code', id: 'a', source: 'two', metadata: { id: 'c' }, outputs: [], execution_count: null },
    ])
    expect(cellAt(text, { id: 'a', index: 0, source: 'two' })).toBe(1)
    expect(cellAt(text, { id: 'c', index: 0, source: 'two' })).toBeNull()
  })

  it('gets its outputs also where the cell had no place for them yet', () => {
    const file = JSON.parse(withOutputs(fileWith([{ cell_type: 'code', source: 'one', metadata: {} }]), 0, [{ output_type: 'stream' }], 3)) as { cells: unknown[] }
    expect(file.cells[0]).toEqual({ cell_type: 'code', source: 'one', metadata: {}, outputs: [{ output_type: 'stream' }], execution_count: 3 })
  })
})

// As another editor writes it: tabs, Windows line breaks, and numbers that
// JavaScript would write otherwise.
const cellText = (cell: Fields) => JSON.stringify(cell, null, '\t').replaceAll('\n', '\n\t\t')
const strange = (...cells: Fields[]) => ['{', '\t"cells": [', ...cells.map(cell => `\t\t${cellText(cell)},`), '\t\t{', '\t\t\t"cell_type": "code",', '\t\t\t"execution_count": 2,', '\t\t\t"metadata": { "size": 1.0, "id": 12345678901234567890 },', '\t\t\t"outputs": [],', '\t\t\t"source": ["y"]', '\t\t}', '\t],', '\t"metadata": {},', '\t"nbformat": 4,', '\t"nbformat_minor": 5', '}', ''].join('\n').replaceAll('\n', '\r\n')

describe('a notebook that another editor wrote', () => {
  it('has only the cell changed whose outputs are', () => {
    const outputs = [{ output_type: 'stream', name: 'stdout', text: ['hi\n'] }]
    expect(withOutputs(strange(code()), 0, outputs, 3)).toBe(strange(code({ outputs, execution_count: 3 })))
  })

  it('finds its cells behind a byte order mark, and keeps that', () => {
    const text = `\uFEFF${written(file([code({ source: 'x' })]))}`
    expect(cellAt(text, { id: null, index: 0, source: 'x' })).toBe(0)
    expect(withOutputs(text, 0, [], 3)).toBe(`\uFEFF${written(file([code({ source: 'x', execution_count: 3 })]))}`)
  })
})
