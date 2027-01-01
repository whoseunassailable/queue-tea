import { describe, expect, it } from 'vitest'

import { readNotebook, withNewCell, withoutCell, withSource } from './notebook'
import type { Notebook, Output } from './notebook'

type Fields = Record<string, unknown>

const code = (over: Fields = {}): Fields => ({ cell_type: 'code', execution_count: null, metadata: {}, outputs: [], source: [], ...over })
const file = (cells: unknown, over: Fields = {}): Fields => ({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5, ...over })
/** The file as Jupyter writes it: one space for each level and a line break at the end. */
const written = (value: Fields, indent = 1) => `${JSON.stringify(value, null, indent)}\n`

const read = (value: Fields): Notebook => {
  const result = readNotebook(JSON.stringify(value))
  if (!result.ok) throw new Error(`The notebook was refused: ${result.why}`)
  return result.notebook
}
const outputsOf = (...outputs: unknown[]): Output[] | undefined => read(file([code({ outputs })])).cells[0]?.outputs

describe('what is a notebook', () => {
  it.each([
    ['notJson', ['', 'print(1)', '{"cells": [']],
    ['notNotebook', ['null', '5', '"text"', '[]', '{}', '{"cells":[]}', '{"nbformat":"4","cells":[]}', '{"nbformat":4}', '{"nbformat":4,"cells":{}}']],
    ['oldVersion', ['{"nbformat":3,"cells":[]}', '{"nbformat":3,"worksheets":[]}', '{"nbformat":2}']],
  ])('refuses with %s', (why, texts) => {
    expect(texts.map(t => [t, readNotebook(t)])).toEqual(texts.map(t => [t, { ok: false, why }]))
  })

  it('reads one without cells', () => {
    expect(readNotebook('{"nbformat":4,"cells":[]}')).toEqual({ ok: true, notebook: { language: 'python', cells: [] } })
  })
})

describe('the language', () => {
  const languageOf = (metadata: Fields) => read(file([], { metadata })).language

  it('comes from language_info, else from the kernel, else it is python', () => {
    expect(languageOf({ language_info: { name: 'julia' }, kernelspec: { language: 'R' } })).toBe('julia')
    expect(languageOf({ kernelspec: { language: 'R' } })).toBe('R')
    expect(languageOf({})).toBe('python')
  })

  it('passes over what is empty or no text', () => {
    expect(languageOf({ language_info: { name: '' }, kernelspec: { language: 'R' } })).toBe('R')
    expect(languageOf({ language_info: { name: 5 }, kernelspec: { language: '' } })).toBe('python')
  })
})

describe('the cells', () => {
  it('have their kind, place, source and count', () => {
    expect(read(file([{ cell_type: 'markdown', metadata: {}, source: '# Hi' }, code({ execution_count: 3, source: ['a = 1\n', 'a'] }), { cell_type: 'raw', metadata: {}, source: ['x'] }])).cells).toEqual([
      { index: 0, kind: 'markdown', source: '# Hi', count: null, outputs: [] },
      { index: 1, kind: 'code', source: 'a = 1\na', count: 3, outputs: [] },
      { index: 2, kind: 'raw', source: 'x', count: null, outputs: [] },
    ])
  })

  it('are raw when their type is not known', () => {
    expect(read(file([{ cell_type: 'heading', source: 'Hi' }, { source: 'x' }])).cells.map(c => c.kind)).toEqual(['raw', 'raw'])
  })

  it('have no source when it is neither text nor a list', () => {
    expect(read(file([code({ source: 5 }), code({ source: null }), { cell_type: 'code' }])).cells.map(c => c.source)).toEqual(['', '', ''])
  })

  it('have no count when it is not a number', () => {
    expect(read(file([code({ execution_count: '3' }), { cell_type: 'code' }, code({ execution_count: 0 })])).cells.map(c => c.count)).toEqual([null, null, 0])
  })

  it('have outputs only when they are code, and none when the outputs are missing or wrong', () => {
    const outputs = [{ output_type: 'stream', name: 'stdout', text: 'hi' }]

    expect(read(file([{ cell_type: 'markdown', outputs }, { cell_type: 'raw', outputs }, { cell_type: 'code' }, code({ outputs: 'hi' })])).cells.map(c => c.outputs)).toEqual([[], [], [], []])
  })
})

describe('the outputs', () => {
  it('are text for a stream, an error when it is stderr', () => {
    expect(outputsOf({ output_type: 'stream', name: 'stdout', text: ['a\n', 'b'] }, { output_type: 'stream', name: 'stderr', text: 'oh' })).toEqual([{ kind: 'text', text: 'a\nb', isError: false }, { kind: 'text', text: 'oh', isError: true }])
  })

  it('are the traceback for an error, or its name and value without one', () => {
    expect(outputsOf({ output_type: 'error', ename: 'ValueError', evalue: 'bad', traceback: ['line 1', 'line 2'] }, { output_type: 'error', ename: 'ValueError', evalue: 'bad' })).toEqual([{ kind: 'text', text: 'line 1\nline 2', isError: true }, { kind: 'text', text: 'ValueError: bad', isError: true }])
  })

  it('have no colour codes in any text', () => {
    const red = '\u001b[0;31mred\u001b[0m [31m]'

    expect(outputsOf(
      { output_type: 'stream', name: 'stdout', text: red },
      { output_type: 'error', ename: 'E', evalue: 'e', traceback: [red] },
      { output_type: 'execute_result', data: { 'text/plain': red } },
    )?.map(o => o.kind === 'text' && o.text)).toEqual(['red [31m]', 'red [31m]', 'red [31m]'])
  })

  it.each(['display_data', 'execute_result'])('take the best form a %s has: PNG, then JPEG, then text', output_type => {
    const all = { 'text/plain': ['a ', 'plot'], 'text/html': '<b>', 'image/jpeg': 'jpg', 'image/png': 'png' }
    const { 'image/png': _, ...noPng } = all
    const { 'image/jpeg': __, ...noImage } = noPng

    expect(outputsOf(...[all, noPng, noImage].map(data => ({ output_type, data })))).toEqual([{ kind: 'image', mime: 'image/png', data: 'png' }, { kind: 'image', mime: 'image/jpeg', data: 'jpg' }, { kind: 'text', text: 'a plot', isError: false }])
  })

  it("take the line breaks out of an image's data", () => {
    expect(outputsOf({ output_type: 'display_data', data: { 'image/png': 'iVBO\nRw0K\n' } })).toEqual([{ kind: 'image', mime: 'image/png', data: 'iVBORw0K' }])
  })

  it('name the types of what cannot be shown, sorted, and none for an unknown output', () => {
    expect(outputsOf({ output_type: 'display_data', data: { 'text/html': '<b>', 'application/json': {}, 'image/svg+xml': '<svg>' } }, { output_type: 'widget', data: { 'text/plain': 'x' } })).toEqual([{ kind: 'other', mimes: ['application/json', 'image/svg+xml', 'text/html'] }, { kind: 'other', mimes: [] }])
  })
})

describe("changing a cell's source", () => {
  it('writes the source as lines that keep their line breaks, and leaves the rest', () => {
    const cell = { cell_type: 'markdown', id: 'm', metadata: { tags: ['x'] }, source: ['old'], strange: 1 }
    const text = written(file([cell, code({ source: ['b'] })], { extra: { deep: [1, null] } }))

    expect(withSource(text, 0, 'one\n\ntwo')).toBe(written(file([{ ...cell, source: ['one\n', '\n', 'two'] }, code({ source: ['b'] })], { extra: { deep: [1, null] } })))
  })

  it('has no empty line after a last line break, and no lines for empty source', () => {
    const text = written(file([code({ source: ['old'] })]))

    expect(withSource(text, 0, 'a\nb\n')).toBe(written(file([code({ source: ['a\n', 'b\n'] })])))
    expect(withSource(text, 0, '')).toBe(written(file([code({ source: [] })])))
  })

  it("empties a code cell's outputs and count, but no other cell's", () => {
    const ran = { execution_count: 4, outputs: [{ output_type: 'stream', name: 'stdout', text: 'hi' }] }
    const text = written(file([code({ ...ran, source: ['a'] }), code({ ...ran, source: ['b'] })]))

    expect(withSource(text, 1, 'c')).toBe(written(file([code({ ...ran, source: ['a'] }), code({ source: ['c'] })])))
  })

  it('gives the text back as it was when the source already says that', () => {
    const text = '{"nbformat":4,  "cells":[{"cell_type":"code","source":["a\\n","b"],"execution_count":2,"outputs":[]},{"cell_type":"code","source":"c"}]}'

    expect(withSource(text, 0, 'a\nb')).toBe(text)
    expect(withSource(text, 1, 'c')).toBe(text)
  })
})

describe('adding and removing a cell', () => {
  const a = code({ source: ['a'] })
  const b = code({ source: ['b'] })
  const newCode = { cell_type: 'code', execution_count: null, id: 'new', metadata: {}, outputs: [], source: [] }
  const newMarkdown = { cell_type: 'markdown', id: 'new', metadata: {}, source: [] }

  it('puts an empty cell directly after the one given', () => {
    expect(withNewCell(written(file([a, b])), 0, 'code', 'new')).toBe(written(file([a, newCode, b])))
    expect(withNewCell(written(file([a, b])), 1, 'markdown', 'new')).toBe(written(file([a, b, newMarkdown])))
  })

  it('puts it first for -1, also in a notebook without cells', () => {
    expect(withNewCell(written(file([a])), -1, 'markdown', 'new')).toBe(written(file([newMarkdown, a])))
    expect(withNewCell(written(file([])), -1, 'code', 'new')).toBe(written(file([newCode])))
  })

  it('writes the id only from version 4.5 on', () => {
    const versions: [Fields, boolean][] = [[{ nbformat_minor: 4 }, false], [{ nbformat_minor: 5 }, true], [{ nbformat_minor: 6 }, true], [{ nbformat: 5, nbformat_minor: 0 }, true]]
    const hasId = (over: Fields) => withNewCell(written(file([], over)), -1, 'code', 'new').includes('"id": "new"')

    expect(versions.map(([over]) => [over, hasId(over)])).toEqual(versions)
    expect(withNewCell(written(file([], { nbformat_minor: 4 })), -1, 'markdown', 'new')).toBe(written(file([{ cell_type: 'markdown', metadata: {}, source: [] }], { nbformat_minor: 4 })))
  })

  it('takes a cell away', () => {
    expect(withoutCell(written(file([a, b])), 0)).toBe(written(file([b])))
    expect(withoutCell(written(file([a])), 0)).toBe(written(file([])))
  })
})

describe('how the file is written', () => {
  const old = code({ source: ['old'] })
  const now = code({ source: ['new'] })

  it('keeps the spaces before the first key, and one on a single line on that line', () => {
    for (const indent of [1, 2, 4]) expect(withSource(written(file([old]), indent), 0, 'new')).toBe(written(file([now]), indent))
    expect(withSource(JSON.stringify(file([old])), 0, 'new')).toBe(JSON.stringify(file([now])))
  })

  it('ends with a line break only when the file did', () => {
    const text = written(file([old, old]))

    expect(withoutCell(text, 1).endsWith('}\n')).toBe(true)
    expect(withoutCell(text.trimEnd(), 1).endsWith('}')).toBe(true)
  })

  it('gives the text back as it was for a cell that does not exist', () => {
    const text = JSON.stringify(file([old])).replace(',', ' ,  ')

    expect([withSource(text, 1, 'x'), withSource(text, -1, 'x'), withNewCell(text, 1, 'code', 'new'), withNewCell(text, -2, 'code', 'new'), withoutCell(text, 1), withoutCell(text, -1)]).toEqual(Array(6).fill(text))
  })

  it('gives the text back when it is no notebook it can read', () => {
    for (const text of ['not json', '{"cells":[]}', '{"nbformat":3,"cells":[{"cell_type":"code","source":"a"}]}']) {
      expect([withSource(text, 0, 'x'), withNewCell(text, -1, 'code', 'new'), withoutCell(text, 0)]).toEqual([text, text, text])
    }
  })
})

describe('a notebook that is odd, but still one', () => {
  const file = (over: object) => JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells: [], ...over })
  const outputsOf = (...outputs: unknown[]) => {
    const read = readNotebook(file({ cells: [{ cell_type: 'code', source: '', outputs }] }))

    return read.ok ? read.notebook.cells[0]?.outputs : read.why
  }

  it('is read past a cell or an output that is nothing', () => {
    const read = readNotebook(file({ cells: [null, { cell_type: 'code', source: 'a' }] }))
    expect(read.ok && read.notebook.cells.map(cell => [cell.kind, cell.source])).toEqual([['raw', ''], ['code', 'a']])
    expect(outputsOf(null, 7)).toEqual([{ kind: 'other', mimes: [] }, { kind: 'other', mimes: [] }])
  })

  it('is read when a picture or a text in it is neither words nor lines', () => {
    expect(outputsOf({ output_type: 'display_data', data: { 'image/png': 7 } }, { output_type: 'display_data', data: { 'text/plain': { a: 1 } } })).toEqual([{ kind: 'image', mime: 'image/png', data: '' }, { kind: 'text', text: '', isError: false }])
  })

  it('has an empty text where one was printed', () => {
    expect(outputsOf({ output_type: 'execute_result', data: { 'text/plain': '' } })).toEqual([{ kind: 'text', text: '', isError: false }])
  })

  it('takes new words into a cell that was nothing, or stays as it is, but never fails', () => {
    const text = file({ cells: [null, { cell_type: 'markdown', source: 'a' }] })
    expect(() => withSource(text, 0, 'new')).not.toThrow()
    expect(readNotebook(withSource(text, 0, 'new')).ok).toBe(true)
  })

  it('has every other terminal code taken out: hiding the cursor, links, character sets', () => {
    const said = (text: string) => outputsOf({ output_type: 'stream', name: 'stdout', text })
    expect(said('\u001b[?25lbusy\u001b[?25h')).toEqual([{ kind: 'text', text: 'busy', isError: false }])
    expect(said('\u001b]8;;http://a.b\u0007link\u001b]8;;\u001b\\ after')).toEqual([{ kind: 'text', text: 'link after', isError: false }])
    expect(said('\u001b(Bplain')).toEqual([{ kind: 'text', text: 'plain', isError: false }])
  })

  it('shows a line that was written over as it ended, as a terminal does', () => {
    const said = (text: string) => outputsOf({ output_type: 'stream', name: 'stderr', text })
    expect(said('10%\r50%\r100%\ndone\r\nnext')).toEqual([{ kind: 'text', text: '100%\ndone\nnext', isError: true }])
    expect(said('10%\r50%\r')).toEqual([{ kind: 'text', text: '50%', isError: true }])
  })

  it('reads a very long output in no time, whatever it is made of', () => {
    for (const odd of ['\r', 'a\r', '\u001b]', '\u001b[1']) {
      const start = performance.now()
      outputsOf({ output_type: 'stream', name: 'stdout', text: `${odd.repeat(100_000)}a` })
      expect(performance.now() - start).toBeLessThan(1_000)
    }
  })

  it('has the codes taken out that move and clear, not only the colours', () => {
    expect(outputsOf({ output_type: 'stream', name: 'stdout', text: '\u001b[2K\u001b[1;32m50%\u001b[0m\u001b[1A' })).toEqual([{ kind: 'text', text: '50%', isError: false }])
  })

  it('gives a new cell its id from version 5 on, also when no minor version is written', () => {
    expect(JSON.parse(withNewCell(JSON.stringify({ nbformat: 5, metadata: {}, cells: [] }), -1, 'markdown', 'new')).cells[0].id).toBe('new')
  })
})

// As another editor writes it: tabs, Windows line breaks, and numbers that
// JavaScript would write otherwise.
const cellText = (cell: Fields) => JSON.stringify(cell, null, '\t').replaceAll('\n', '\n\t\t')
const strange = (...cells: Fields[]) => ['{', '\t"cells": [', ...cells.map(cell => `\t\t${cellText(cell)},`), '\t\t{', '\t\t\t"cell_type": "code",', '\t\t\t"execution_count": 2,', '\t\t\t"metadata": { "size": 1.0, "id": 12345678901234567890 },', '\t\t\t"outputs": [],', '\t\t\t"source": ["y"]', '\t\t}', '\t],', '\t"metadata": {},', '\t"nbformat": 4,', '\t"nbformat_minor": 5', '}', ''].join('\n').replaceAll('\n', '\r\n')

describe('a notebook that another editor wrote', () => {
  it('has only the cell changed whose source is', () => {
    expect(withSource(strange(code({ source: ['old'] })), 0, 'one\ntwo')).toBe(strange(code({ source: ['one\n', 'two'] })))
  })

  it('keeps its numbers and line breaks when a cell is added or taken away', () => {
    for (const text of [withNewCell(strange(code()), 0, 'code', 'new'), withoutCell(strange(code()), 0)]) {
      expect(text).toContain('"metadata": { "size": 1.0, "id": 12345678901234567890 }')
      expect(text.replaceAll('\r\n', '')).not.toContain('\n')
    }
  })

  it('opens with a byte order mark before it, and keeps that', () => {
    const text = `\uFEFF${written(file([code({ source: ['a'] })]))}`
    expect(readNotebook(text)).toEqual({ ok: true, notebook: { language: 'python', cells: [{ index: 0, kind: 'code', source: 'a', count: null, outputs: [] }] } })
    expect(withSource(text, 0, 'b')).toBe(`\uFEFF${written(file([code({ source: ['b'] })]))}`)
  })
})
