// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { EditorScreen } from './monaco'

// The real editor. jsdom lacks the few things below that it asks a browser for.
const PLACE = { realm: 'demo', questId: null }
const PATH = 'src/a.ts'
let made: typeof import('./monaco')
let models: () => { path: string; text: string }[]
beforeAll(async () => {
  window.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) as never
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as never
  globalThis.CSS = { escape: (name: string) => name } as never
  document.queryCommandSupported = () => false
  made = await import('./monaco')
  const { editor } = await import('monaco-editor')
  models = () => editor.getModels().map(model => ({ path: model.uri.path.slice(1), text: model.getValue() }))
})

let edits: [string, string][]
let cursors: [number, number][]
let screens: EditorScreen[]
beforeEach(() => {
  edits = []
  cursors = []
  screens = []
})
afterEach(() => {
  screens.forEach(screen => screen.dispose())
  models().forEach(({ path }) => made.forgetFile(PLACE, path))
})
const pane = () => {
  const box = document.createElement('div')
  document.body.append(box)
  const screen = made.makeEditor(box, PLACE, { onEdit: (path, text) => edits.push([path, text]), onSave: () => {}, onCursor: (line, column) => cursors.push([line, column]), onGoTo: () => {}, onFocus: () => {}, onAsk: () => {}, onTell: () => {}, onUses: async () => ({ files: [], isAll: true }) })
  screens.push(screen)

  return screen
}
const shown = (text: string, rev = 1, path = PATH) => ({ path, text, rev, language: 'plaintext', isReadOnly: false })
// One letter before the first line.
const type = (screen: EditorScreen) => {
  const lines = screen.picked()!
  expect(screen.replace(lines, `x${lines.text}`)).toBe(true)
}

describe('a file’s own line endings and byte order mark', () => {
  it.each([
    ['as they were', 'one\r\ntwo\r\n', 'xone\r\ntwo\r\n'],
    ['with their mark', '\uFEFFone\ntwo\n', '\uFEFFxone\ntwo\n'],
  ])('stay %s while it is written in', (_how, text, after) => {
    const screen = pane()
    screen.show(shown(text))
    type(screen)
    expect(edits.at(-1)).toEqual([PATH, after])
  })

  it('are the disk’s new ones once the file came back with others', () => {
    const screen = pane()
    screen.show(shown('one\r\ntwo\r\n'))
    screen.show(shown('one\ntwo\nthree\n', 2))
    type(screen)
    expect(edits.at(-1)).toEqual([PATH, 'xone\ntwo\nthree\n'])
  })

  it('has one mark after it was read again, not two', () => {
    const screen = pane()
    screen.show(shown('\uFEFFone\n'))
    screen.show(shown('\uFEFFone\ntwo\n', 2))
    type(screen)
    expect(edits.at(-1)).toEqual([PATH, '\uFEFFxone\ntwo\n'])
  })

  it('showing a file with mixed endings in a second pane is no edit', () => {
    const text = 'one\r\ntwo\nthree\r\n'
    pane().show(shown(text))
    pane().show(shown(text))
    expect(edits).toEqual([])
  })
})

describe('where the cursor is', () => {
  it('is said of each file as it comes to the front, not only once it moves', () => {
    const screen = pane()
    screen.show(shown('one\ntwo\n'))
    expect(cursors.at(-1)).toEqual([1, 1])
    screen.reveal(2, 3)
    screen.show(shown('other\n', 1, 'src/b.ts'))
    expect(cursors.at(-1)).toEqual([1, 1])
    screen.show(shown('one\ntwo\n'))
    expect(cursors.at(-1)).toEqual([2, 3])
  })
})

describe('long lines', () => {
  it('wrap in Markdown and plain text, and run on in code', async () => {
    const { editor } = await import('monaco-editor')
    const screen = pane()
    const wraps = () => editor.getEditors().at(-1)?.getOption(editor.EditorOption.wordWrap)
    screen.show({ ...shown('# Long\n'), path: 'a.md', language: 'markdown' })
    expect(wraps()).toBe('on')
    screen.show({ ...shown('const a = 1\n'), path: 'b.ts', language: 'typescript' })
    expect(wraps()).toBe('off')
    screen.show(shown('words\n', 1, 'c.txt'))
    expect(wraps()).toBe('on')
  })
})

describe('a newer text for the file on screen', () => {
  it('leaves the cursor where it is', () => {
    const screen = pane()
    screen.show(shown('one\ntwo\nthree\n'))
    screen.reveal(2, 2)
    screen.show(shown('one\ntwo\nthree\nfour\n', 2))
    expect(screen.picked()).toMatchObject({ from: 2, to: 2, text: 'two\n' })
  })
})

describe('a file that another one brings in', () => {
  it('is known as the disk holds it now, also when it was looked at before', () => {
    const screen = pane()
    screen.show(shown('export const old = 1\n', 1, 'src/w.ts'))
    screen.show(shown('import { w } from "./w"\n'))
    made.learnFile(PLACE, 'src/w.ts', 'export const w = 1\n', 'plaintext')
    expect(models().find(({ path }) => path === 'src/w.ts')?.text).toBe('export const w = 1\n')
  })

  it('leaves one on screen as it is: its words may not be saved yet, though nothing was typed in this editor', () => {
    // As after a rename: the unsaved words are the first text of a new model.
    pane().show(shown('not saved\n', 1, 'src/w.ts'))
    made.learnFile(PLACE, 'src/w.ts', 'saved\n', 'plaintext')
    expect(models().find(({ path }) => path === 'src/w.ts')?.text).toBe('not saved\n')
  })

  it('keeps what was typed in it', () => {
    const screen = pane()
    screen.show(shown('old\n', 1, 'src/w.ts'))
    type(screen)
    screen.show(shown('import { w } from "./w"\n'))
    made.learnFile(PLACE, 'src/w.ts', 'new\n', 'plaintext')
    expect(models().find(({ path }) => path === 'src/w.ts')?.text).toBe('xold\n')
  })
})

describe('where you were in a file', () => {
  const LINES = Array.from({ length: 80 }, (_, i) => `line ${i + 1}`).join('\n')

  it('is found again after another look or page, in every open file, until the file is closed', () => {
    const first = pane()
    first.show(shown(LINES))
    first.reveal(40, 3)
    first.show(shown(LINES, 1, 'src/b.ts'))
    first.reveal(7, 1)
    first.dispose()
    screens.length = 0
    const back = pane()
    back.show(shown(LINES, 1, 'src/b.ts'))
    expect(cursors.at(-1)).toEqual([7, 1])
    back.show(shown(LINES))
    expect(cursors.at(-1)).toEqual([40, 3])
    back.dispose()
    screens.length = 0
    made.forgetFile(PLACE, PATH)
    pane().show(shown(LINES))
    expect(cursors.at(-1)).toEqual([1, 1])
  })
})
