// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FileRead } from '../../../../../shared/files'
import type { KernelInfo } from '../../../../../shared/kernel'
import { fakeEngine } from '../../../../test_support'
import { createFileStore, fileStores } from '../state_management/file_store'
import type { NotebookRuns } from '../state_management/notebook_runs'
import type { Doc } from '../state_management/file_store'
import { FileView } from './file_view'
import { BytesView, LogView, NotebookView, PageView, PdfView, PictureView, TableView } from './other_views'

const bytes = (data: string): Extract<FileRead, { kind: 'bytes' }> => ({ kind: 'bytes', data: btoa(data), bytes: data.length, stamp: 's' })
const noop = () => {}
afterEach(cleanup)

describe('a picture', () => {
  it('says its size, and that one can’t be drawn', () => {
    render(<PictureView path="a/tea.png" read={bytes('xyz')} />)
    const img = screen.getByRole<HTMLImageElement>('img', { name: 'a/tea.png' })
    expect(img.src).toMatch(/^data:image\/png;base64,/)
    Object.defineProperties(img, { naturalWidth: { value: 40 }, naturalHeight: { value: 30 } })
    fireEvent.load(img)
    expect(screen.getByText(/40 × 30/)).toBeTruthy()
    fireEvent.error(img)
    expect(screen.getByText('This picture can’t be drawn. The file may be damaged.')).toBeTruthy()
  })

  it('draws a drawing from its text', () => {
    render(<PictureView path="a.svg" read={{ kind: 'text', text: '<svg>#</svg>', stamp: 's', isReadOnly: false }} />)
    expect(screen.getByRole<HTMLImageElement>('img').src).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg>#</svg>')}`)
  })

  it('is drawn once the damaged file was mended', () => {
    const { rerender } = render(<PictureView path="a.png" read={bytes('bad')} />)
    fireEvent.error(screen.getByRole('img'))
    rerender(<PictureView path="a.png" read={bytes('good')} />)
    expect(screen.getByRole('img', { name: 'a.png' })).toBeTruthy()
  })

  it('a damaged one says nothing about the next one in its tab', () => {
    const { engine } = fakeEngine()
    const store = createFileStore(engine, { realm: 'demo', questId: null })
    const doc = (path: string): Doc => ({ path, status: 'ready', message: null, read: bytes(path), text: '', saved: '', stamp: 's', isSaving: false, problem: null, theirs: null, rev: 1, born: 1 })
    const view = (path: string) => <FileView engine={engine} store={store} runs={fileStores(engine).runs} doc={doc(path)} look="view" spot={null} order={null} onOrder={noop} on={{ onEdit: noop, onSave: noop, onCursor: noop, onGoTo: noop, onFocus: noop }} onSpot={noop} onFile={noop} onProblem={noop} />
    const { rerender } = render(view('bad.png'))
    fireEvent.error(screen.getByRole('img'))
    rerender(view('good.png'))
    expect(screen.getByRole('img', { name: 'good.png' })).toBeTruthy()
  })
})

describe('a page and a PDF', () => {
  it('runs no script of the page and gives it nothing of the app', () => {
    render(<PageView path="a.html" text="<script>1</script>" />)
    const frame = screen.getByTitle<HTMLIFrameElement>('Preview of a.html')
    expect(frame.getAttribute('sandbox')).toBe('')
    // Its own rule comes before a word of the page, so nothing in it reaches the network or this computer's files.
    expect(frame.getAttribute('srcdoc')).toMatch(/^<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><script>1<\/script>$/)
  })

  it('asks for a PDF by its own place, with every name made safe', () => {
    const { rerender } = render(<PdfView place={{ realm: 'demo', questId: 'q 1' }} path="a b/c#?.pdf" stamp="1" />)
    expect(screen.getByTitle('a b/c#?.pdf').getAttribute('src')).toBe('note-file://folder/demo/q%201/a%20b/c%23%3F.pdf')
    rerender(<PdfView place={{ realm: 'demo', questId: null }} path="c.pdf" stamp="2" />)
    expect(screen.getByTitle('c.pdf').getAttribute('src')).toBe('note-file://folder/demo/-/c.pdf')
  })
})

describe('bytes', () => {
  it('shows the first rows and more when asked', () => {
    render(<BytesView read={bytes('A'.repeat(16 * 250))} />)
    const rows = () => document.querySelector('pre')!.textContent!.trim().split('\n').length
    expect(rows()).toBe(200)
    expect(document.querySelector('pre')!.textContent).toContain('41 41')
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(rows()).toBe(250)
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
  })
})

describe('a log', () => {
  const LOG = 'INFO started\nERROR no kettle\nWARN cold water\nINFO done\n'
  const lines = () => [...document.querySelectorAll('.fl-lines code')].map(one => one.textContent)

  it('shows only the picked kinds and words', () => {
    render(<LogView text={LOG} />)
    expect(lines()).toHaveLength(4)
    const error = document.querySelectorAll('.fl-find .chip-btn')[0]!
    fireEvent.click(error)
    expect(error.getAttribute('aria-pressed')).toBe('true')
    expect(lines()).toEqual(['ERROR no kettle'])
    fireEvent.click(error)
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'water' } })
    expect(lines()).toEqual(['WARN cold water'])
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'milk' } })
    expect(lines()).toEqual([])
  })

  it('shows the end of a long one first', () => {
    render(<LogView text={Array.from({ length: 2_500 }, (_, i) => `line ${i + 1}`).join('\n')} />)
    expect(lines()).toHaveLength(2_000)
    expect(lines().at(-1)).toBe('line 2500')
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(lines()[0]).toBe('line 1')
  })
})

describe('a table', () => {
  const cell = (row: number, column: number) => screen.getByRole<HTMLInputElement>('textbox', { name: new RegExp(`${row}\\D+${column}`) })

  it('changes one cell and nothing else, and Escape leaves it', () => {
    const onEdit = vi.fn()
    render(<TableView path="a.csv" text={'name,town\r\nAda,"Lon,don"\r\n'} isReadOnly={false} onEdit={onEdit} />)
    fireEvent.input(cell(2, 1), { target: { value: 'Eve' } })
    expect(onEdit).toHaveBeenCalledWith('name,town\r\nEve,"Lon,don"\r\n')
    // Left with Escape and nothing typed, it changes nothing.
    fireEvent.keyDown(cell(2, 2), { key: 'Escape' })
    expect(cell(2, 2).value).toBe('Lon,don')
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('says when there is nothing in it, and can’t be written in when the file can’t', () => {
    const { rerender } = render(<TableView path="a.csv" text="" isReadOnly onEdit={noop} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    rerender(<TableView path="a.csv" text="a,b" isReadOnly onEdit={noop} />)
    expect(cell(1, 1).readOnly).toBe(true)
  })
})

describe('a notebook', () => {
  const BOOK = JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: { language_info: { name: 'python' } }, cells: [
    { cell_type: 'markdown', id: 'a', metadata: {}, source: '# Tea' },
    { cell_type: 'code', id: 'b', metadata: {}, execution_count: 3, source: ['x = 1\n', 'x'], outputs: [{ output_type: 'stream', name: 'stdout', text: 'one' }, { output_type: 'error', ename: 'E', evalue: 'bad', traceback: ['bad kettle'] }] },
  ] })
  const cells = () => [...document.querySelectorAll<HTMLElement>('.fl-cell')]
  const HERE = { realm: 'demo', questId: null }
  const runsWith = (kernel: Partial<KernelInfo> | null = null, more: Partial<NotebookRuns> = {}): NotebookRuns => ({
    ...fileStores(fakeEngine().engine).runs,
    kernelOf: () => (kernel === null ? null : { place: HERE, path: 'a.ipynb', state: 'idle', python: '3.12.1', waiting: [], ...kernel }),
    run: vi.fn(async () => {}),
    interrupt: vi.fn(async () => {}),
    end: vi.fn(async () => {}),
    ...more,
  })
  const at = { place: HERE, path: 'a.ipynb', runs: runsWith() }

  it('runs a cell by its button and by the keys Jupyter has, and all of them', () => {
    const runs = runsWith()
    render(<NotebookView {...at} runs={runs} text={BOOK} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    const code = within(cells()[1]!).getByRole('textbox')
    fireEvent.click(screen.getByRole('button', { name: 'Run cell 2' }))
    // Taken, so it puts no line break in the cell; a plain Enter does.
    expect(fireEvent.keyDown(code, { key: 'Enter', ctrlKey: true })).toBe(false)
    expect(fireEvent.keyDown(code, { key: 'Enter' })).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Run all' }))
    expect(vi.mocked(runs.run).mock.calls).toEqual([[HERE, 'a.ipynb', [1]], [HERE, 'a.ipynb', [1]], [HERE, 'a.ipynb', 'all']])
    expect(screen.queryByRole('button', { name: 'Run cell 1' })).toBeNull()
  })

  it('goes on to the next cell with Shift+Enter', () => {
    const two = JSON.stringify({ ...(JSON.parse(BOOK) as object), cells: ['x', 'y'].map(id => ({ cell_type: 'code', id, metadata: {}, execution_count: null, source: id, outputs: [] })) })
    render(<NotebookView {...at} text={two} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    fireEvent.keyDown(within(cells()[0]!).getByRole('textbox'), { key: 'Enter', shiftKey: true })
    expect(document.activeElement).toBe(within(cells()[1]!).getByRole('textbox'))
  })

  it('shows what runs and what waits, and stops it', () => {
    const runs = runsWith({ state: 'busy', waiting: ['1'] }, { statesOf: () => new Map([[1, 'running']]) })
    render(<NotebookView {...at} runs={runs} text={BOOK} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    expect(cells()[1]!.textContent).toContain('[*]')
    expect(screen.getByRole('status').textContent).toBe('Python 3.12.1: 1 cell running.')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Run all' }).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(runs.interrupt).toHaveBeenCalledWith(HERE, 'a.ipynb')
  })

  it('ends its Python only after asking', () => {
    const runs = runsWith({})
    render(<NotebookView {...at} runs={runs} text={BOOK} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'End Python' }))
    expect(runs.end).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End Python' }))
    expect(runs.end).toHaveBeenCalledWith(HERE, 'a.ipynb')
  })

  it('says why cells couldn’t run, and offers no run for another language', () => {
    render(<NotebookView {...at} runs={runsWith(null, { problemOf: () => 'Install ipykernel.' })} text={BOOK.replace('python', 'julia')} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    expect(screen.getByRole('alert').textContent).toBe('Install ipykernel.')
    expect(screen.queryByRole('button', { name: /^Run/ })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('1 code cell in Julia. Cells can be read here; run them in Jupyter.')
  })

  it('shows text, code and what the code said', () => {
    render(<NotebookView {...at} text={BOOK} isReadOnly={false} onEdit={noop} onWeb={noop} />)
    expect(screen.getByRole('heading', { name: 'Tea' })).toBeTruthy()
    expect(within(cells()[1]!).getByRole<HTMLTextAreaElement>('textbox').value).toBe('x = 1\nx')
    expect(cells()[1]!.textContent).toContain('[3]')
    expect(document.querySelector('.fl-out.error')!.textContent).toContain('bad kettle')
  })

  it('writes in a cell, adds one and removes one', () => {
    const onEdit = vi.fn<(text: string) => void>()
    render(<NotebookView {...at} text={BOOK} isReadOnly={false} onEdit={onEdit} onWeb={noop} />)
    const sources = () => (JSON.parse(onEdit.mock.lastCall![0]) as { cells: { source: string | string[]; cell_type: string }[] }).cells.map(one => [one.source].flat().join(''))
    fireEvent.click(within(cells()[0]!).getByRole('button', { name: 'Edit' }))
    fireEvent.input(within(cells()[0]!).getByRole('textbox'), { target: { value: '# Coffee' } })
    expect(sources()).toEqual(['# Coffee', 'x = 1\nx'])
    fireEvent.click(within(cells()[0]!).getByRole('button', { name: /code/i }))
    expect(sources()).toEqual(['# Tea', '', 'x = 1\nx'])
    fireEvent.click(within(cells()[1]!).getByRole('button', { name: /remove/i }))
    expect(sources()).toEqual(['# Tea'])
  })

  it('says why a file isn’t one, and offers no change when it can’t be written', () => {
    const { rerender } = render(<NotebookView {...at} text="{" isReadOnly={false} onEdit={noop} onWeb={noop} />)
    expect(document.querySelector('.hint')!.textContent).not.toBe('')
    expect(cells()).toHaveLength(0)
    rerender(<NotebookView {...at} text={BOOK} isReadOnly onEdit={noop} onWeb={noop} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

it('draws a Mermaid file as its diagram', async () => {
  const { engine } = fakeEngine()
  const store = createFileStore(engine, { realm: 'demo', questId: null })
  const doc: Doc = { path: 'flow.mmd', status: 'ready', message: null, read: { kind: 'text', text: 'flowchart LR\n  A --> B', stamp: 's', isReadOnly: false }, text: 'flowchart LR\n  A --> B', saved: '', stamp: 's', isSaving: false, problem: null, theirs: null, rev: 1, born: 1 }
  render(<FileView engine={engine} store={store} runs={fileStores(engine).runs} doc={doc} look="view" spot={null} order={null} onOrder={noop} on={{ onEdit: noop, onSave: noop, onCursor: noop, onGoTo: noop, onFocus: noop }} onSpot={noop} onFile={noop} onProblem={noop} />)
  await vi.waitFor(() => expect(document.querySelector<HTMLImageElement>('.dgm img')?.src).toMatch(/^data:image\/svg/), { timeout: 10_000 })
})
