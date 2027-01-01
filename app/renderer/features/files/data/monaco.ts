import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import CssWorker from 'monaco-editor/language/css/css.worker?worker'
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker?worker'

import type { Place } from '../../../../shared/files'
import { t } from '../../../l10n/en'
import TsWorker from './ts_worker?worker'

// The only file that knows Monaco, loaded when an editor is first shown.
self.MonacoEnvironment = {
  getWorker: (_, label) => {
    if (label === 'json') return new JsonWorker()
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker()
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker()
    if (label === 'typescript' || label === 'javascript') return new TsWorker()

    return new EditorWorker()
  },
}

// The editor knows the open files and not the project's packages, so what a
// name means can't be judged here: only how the code is written is.
const { typescriptDefaults, javascriptDefaults, JsxEmit, ModuleKind, ModuleResolutionKind, ScriptTarget } = monaco.typescript
for (const defaults of [typescriptDefaults, javascriptDefaults]) {
  defaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false, noSuggestionDiagnostics: true, onlyVisible: true })
  defaults.setCompilerOptions({ allowJs: true, allowNonTsExtensions: true, jsx: JsxEmit.Preserve, module: ModuleKind.ESNext, moduleResolution: ModuleResolutionKind.NodeJs, target: ScriptTarget.ESNext })
  defaults.setEagerModelSync(true)
  // The editor's own look only at files that are open; the ones below read the
  // others first.
  defaults.setModeConfiguration({ ...defaults.modeConfiguration, references: false, rename: false })
}
monaco.json.jsonDefaults.setDiagnosticsOptions({ validate: true, allowComments: true, trailingCommas: 'ignore', enableSchemaRequest: false })

const colour = (from: CSSStyleDeclaration, name: string, fallback: string): string => {
  const value = from.getPropertyValue(name).trim()

  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback
}

// The app's own paper and ink behind the editor's colours, by day and night.
export const wearTheme = (inside: HTMLElement): void => {
  const root = inside.closest<HTMLElement>('.rm') ?? document.documentElement
  const isNight = root.classList.contains('t-night')
  const style = getComputedStyle(root)
  const [paper, ink] = [colour(style, '--pn-solid', isNight ? '#08181C' : '#FFFAEE'), colour(style, '--ink', isNight ? '#F3EDDD' : '#2A2218')]
  const edge = colour(style, '--gold', isNight ? '#D9A441' : '#B07A1E')
  monaco.editor.defineTheme('queue-tea', {
    base: isNight ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [],
    colors: { 'editor.background': paper, 'editor.foreground': ink, 'editorGutter.background': paper, 'minimap.background': paper, 'editorStickyScroll.background': paper,
      'scrollbarSlider.background': `${edge}59`, 'scrollbarSlider.hoverBackground': `${edge}80`, 'scrollbarSlider.activeBackground': `${edge}A6`,
      'peekView.border': edge, 'peekViewTitle.background': paper, 'peekViewTitleLabel.foreground': ink, 'peekViewEditor.background': paper, 'peekViewEditorGutter.background': paper, 'peekViewResult.background': paper, 'peekViewResult.fileForeground': ink, 'peekViewResult.lineForeground': ink, 'peekViewResult.selectionForeground': ink, 'peekViewResult.selectionBackground': `${edge}40`,
    },
  })
  monaco.editor.setTheme('queue-tea')
}

// Suggestions and hints hang here, outside the panels: a panel's blur makes it
// the frame for everything fixed inside it, which would put them elsewhere.
const makeLayer = (): HTMLElement => {
  const layer = document.createElement('div')
  layer.className = 'monaco-editor fl-layer'
  document.body.append(layer)

  return layer
}

const LOOK = {
  automaticLayout: true,
  fontFamily: 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
  fontSize: 13,
  lineHeight: 20,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  // Menus and hints may leave the pane they belong to.
  fixedOverflowWidgets: true,
  padding: { top: 8, bottom: 8 },
} as const satisfies monaco.editor.IEditorOptions

// Each place is a host of its own, so the editor's lists show a path the way
// the tree does. A host is lower case, so other letters are written as numbers.
const SCHEME = 'place'
const hostOf = ({ realm, questId }: Place): string => `${realm}/${questId ?? '-'}`.replace(/[^a-z0-9-]/g, letter => `_${letter.charCodeAt(0).toString(16)}_`)
const uriOf = (place: Place, path: string): monaco.Uri => monaco.Uri.from({ scheme: SCHEME, authority: hostOf(place), path: `/${path}` })
const pathFrom = (place: Place, uri: monaco.Uri): string | null => (uri.scheme === SCHEME && uri.authority === hostOf(place) ? uri.path.slice(1) : null)

// Files with a text and its language, read because they say a name.
export type Found = { files: { path: string; text: string; language: string }[]; isAll: boolean }
export type EditorEvents = {
  onEdit: (path: string, text: string) => void
  onSave: (path: string) => void
  onCursor: (line: number, column: number) => void
  // Go to definition led to another file.
  onGoTo: (path: string, line: number, column: number) => void
  onFocus: () => void
  // Someone wants to change the lines they picked, by words.
  onAsk: (picked: Picked) => void
  // The files that say a name, for its uses and for renaming it.
  onUses: (path: string, name: string) => Promise<Found>
  onTell: (message: string) => void
}
// Whole lines, with their numbers and what is around them.
export type Picked = { path: string; from: number; to: number; before: string; text: string; after: string }
export type Shown = { path: string; text: string; rev: number; language: string; isReadOnly: boolean }
export type EditorScreen = {
  show: (doc: Shown) => void
  reveal: (line: number, column: number) => void
  format: () => Promise<void>
  // The lines under the selection or the cursor.
  picked: () => Picked | null
  // Puts new lines where the picked ones are; false when they're gone.
  replace: (picked: Picked, text: string) => boolean
  focus: () => void
  dispose: () => void
}

// The mark some programs put before a text. The editor hides it, so it is kept
// beside the model and goes back in front when the text leaves.
const MARK = '\uFEFF'
const marks = new WeakMap<monaco.editor.ITextModel, string>()
// Models that get a text from the disk right now: no pane takes that for typing.
const putting = new WeakSet<monaco.editor.ITextModel>()
// Which version of a model is what was put in: any other was typed in.
const puts = new WeakMap<monaco.editor.ITextModel, number>()
const bare = (text: string): string => (text.startsWith(MARK) ? text.slice(1) : text)
const BREAKS = /\r\n|\r|\n/g
// The line break most lines end with, as the editor counts them, or null for a
// text on one line.
const breakOf = (text: string): '\r\n' | '\n' | null => {
  const all = text.match(BREAKS) ?? []

  return all.length === 0 ? null : all.filter(one => one !== '\n').length > all.length / 2 ? '\r\n' : '\n'
}
const newModel = (text: string, language: string, uri: monaco.Uri): monaco.editor.ITextModel => {
  const model = monaco.editor.createModel(bare(text), language, uri)
  marks.set(model, text.startsWith(MARK) ? MARK : '')
  puts.set(model, model.getAlternativeVersionId())

  return model
}
// Changed on the disk, or in the file's other look. It goes in as one step, so
// ⌘Z brings back what was there, and only what differs is touched, so the
// cursor stays where it is.
const putText = (model: monaco.editor.ITextModel, text: string): void => {
  marks.set(model, text.startsWith(MARK) ? MARK : '')
  const eol = breakOf(text) ?? model.getEOL()
  const next = bare(text).replace(BREAKS, eol)
  putting.add(model)
  try {
    if (model.getEOL() !== eol) model.pushEOL(eol === '\n' ? monaco.editor.EndOfLineSequence.LF : monaco.editor.EndOfLineSequence.CRLF)
    const now = model.getValue()
    if (now !== next) {
      const most = Math.min(now.length, next.length)
      let start = 0
      while (start < most && now[start] === next[start]) start += 1
      let end = 0
      while (end < most - start && now.at(-1 - end) === next.at(-1 - end)) end += 1
      // Never through the middle of a line break or of a letter in two halves.
      const isHalf = (letter: string | undefined) => letter !== undefined && (letter === '\r' || (letter >= '\uD800' && letter <= '\uDBFF'))
      if (isHalf(now[start - 1])) start -= 1
      if (end > 0 && isHalf(now.at(-1 - end))) end -= 1
      const range = monaco.Range.fromPositions(model.getPositionAt(start), model.getPositionAt(now.length - end))
      model.pushStackElement()
      model.pushEditOperations([], [{ range, text: next.slice(start, next.length - end) }], () => null)
      model.pushStackElement()
    }
  } finally {
    putting.delete(model)
  }
  puts.set(model, model.getAlternativeVersionId())
}

// A model is a file's text with its undo steps, shared by both panes.
const modelOf = (place: Place, doc: Shown): monaco.editor.ITextModel => {
  const uri = uriOf(place, doc.path)
  const found = monaco.editor.getModel(uri)
  learned.delete(uri.toString())
  if (found === null) return newModel(doc.text, doc.language, uri)
  // Lines that end in more than one way are held as one here, and are no change.
  if (`${marks.get(found) ?? ''}${found.getValue(monaco.editor.EndOfLinePreference.LF)}` !== doc.text.replace(BREAKS, '\n') || (breakOf(doc.text) ?? found.getEOL()) !== found.getEOL()) putText(found, doc.text)
  if (found.getLanguageId() !== doc.language) monaco.editor.setModelLanguage(found, doc.language)

  return found
}
// Files the open one refers to, so go to definition finds them. One that was
// typed in is left alone; the oldest go when there are many.
const learned = new Set<string>()
const MOST_LEARNED = 300
export const learnFile = (place: Place, path: string, text: string, language: string): void => {
  const uri = uriOf(place, path)
  const known = monaco.editor.getModel(uri)
  // One a tab shows is known by it, and is only brought up to date; one on
  // screen not even that, since its own store reads the disk for it.
  if (known !== null && !learned.delete(uri.toString())) {
    if (!known.isAttachedToEditor() && puts.get(known) === known.getAlternativeVersionId()) putText(known, text)

    return
  }
  if (known === null) newModel(text, language, uri)
  else putText(known, text)
  learned.add(uri.toString())
  for (const old of [...learned].slice(0, Math.max(0, learned.size - MOST_LEARNED))) {
    learned.delete(old)
    monaco.editor.getModel(monaco.Uri.parse(old))?.dispose()
  }
}
// Where each open file was left, for the editor that shows it next: one goes
// away with its page, or while the file is looked at another way.
const leftAt = new Map<string, monaco.editor.ICodeEditorViewState>()
export const forgetFile = (place: Place, path: string): void => {
  const uri = uriOf(place, path)
  leftAt.delete(uri.toString())
  monaco.editor.getModel(uri)?.dispose()
}

// Every place a name is used, asked of the editor's own TypeScript once the
// files that say it are there. It knows them by their text, open or not.
const LINKED = ['typescript', 'javascript'] as const
const askers = new Set<{ place: Place; on: EditorEvents }>()
type InFile = { fileName: string; textSpan: { start: number; length: number }; prefixText?: string; suffixText?: string }
const askerOf = (model: monaco.editor.ITextModel) => [...askers].find(one => pathFrom(one.place, model.uri) !== null)
const spansOf = async (model: monaco.editor.ITextModel, at: monaco.Position, find: (worker: monaco.typescript.TypeScriptWorker, file: string, offset: number) => Promise<readonly InFile[] | undefined>) => {
  const name = model.getWordAtPosition(at)?.word
  const asker = askerOf(model)
  if (name === undefined || asker === undefined) return null
  const version = model.getVersionId()
  const found = await asker.on.onUses(pathFrom(asker.place, model.uri) ?? '', name)
  for (const { path, text, language } of found.files) learnFile(asker.place, path, text, language)
  const known = monaco.editor.getModels().filter(one => LINKED.some(language => language === one.getLanguageId()) && pathFrom(asker.place, one.uri) !== null)
  const connect = await (model.getLanguageId() === 'javascript' ? monaco.typescript.getJavaScriptWorker() : monaco.typescript.getTypeScriptWorker())
  const worker = await connect(...known.map(one => one.uri))
  // Typed in meanwhile: the places would be off.
  if (model.isDisposed() || model.getVersionId() !== version) return null
  const spans = (await find(worker, model.uri.toString(), model.getOffsetAt(at))) ?? []

  return {
    isAll: found.isAll,
    spans: spans.flatMap(({ fileName, textSpan: { start, length }, prefixText = '', suffixText = '' }) => {
      const uri = monaco.Uri.parse(fileName)
      const held = monaco.editor.getModel(uri)

      return held === null ? [] : [{ uri, range: monaco.Range.fromPositions(held.getPositionAt(start), held.getPositionAt(start + length)), prefixText, suffixText }]
    }),
  }
}
const NAME = /^#?[\p{L}_$][\p{L}\p{N}_$]*$/u
// Only a file on screen is ever saved, so a name that others use too stays as
// it is, and why is said.
const renamesOf = async (model: monaco.editor.ITextModel, at: monaco.Position) => {
  const found = await spansOf(model, at, (worker, file, offset) => worker.findRenameLocations(file, offset, false, false, true))
  if (found === null || found.spans.length === 0) return { spans: [], refusal: t.code.renameNone }
  const others = new Set(found.spans.map(({ uri }) => uri.toString()).filter(uri => uri !== model.uri.toString()))
  if (others.size > 0) return { spans: [], refusal: t.code.renameElsewhere(others.size) }

  return found.isAll ? { spans: found.spans, refusal: null } : { spans: [], refusal: t.code.renameUnsure }
}
for (const language of LINKED) {
  monaco.languages.registerReferenceProvider(language, {
    provideReferences: async (model, at) => {
      const found = await spansOf(model, at, (worker, file, offset) => worker.getReferencesAtPosition(file, offset))
      if (found?.isAll === false) askerOf(model)?.on.onTell(t.code.usesCut)

      return found?.spans ?? []
    },
  })
  monaco.languages.registerRenameProvider(language, {
    // Asked before the box for the new name opens; the editor shows a refusal
    // only here.
    resolveRenameLocation: async (model, at) => {
      const word = model.getWordAtPosition(at)
      const range = word === null ? monaco.Range.fromPositions(at) : new monaco.Range(at.lineNumber, word.startColumn, at.lineNumber, word.endColumn)
      const { refusal } = await renamesOf(model, at)

      return { range, text: word?.word ?? '', ...(refusal === null ? {} : { rejectReason: refusal }) }
    },
    provideRenameEdits: async (model, at, name) => {
      const { spans, refusal } = NAME.test(name) ? await renamesOf(model, at) : { spans: [], refusal: t.code.renameBad }
      if (refusal !== null) askerOf(model)?.on.onTell(refusal)

      return { edits: spans.map(({ uri, range, prefixText, suffixText }) => ({ resource: uri, versionId: model.getVersionId(), textEdit: { range, text: `${prefixText}${name}${suffixText}` } })) }
    },
  })
}

export const makeEditor = (box: HTMLElement, place: Place, on: EditorEvents): EditorScreen => {
  wearTheme(box)
  const asker = { place, on }
  askers.add(asker)
  const layer = makeLayer()
  const editor = monaco.editor.create(box, { ...LOOK, overflowWidgetsDomNode: layer, model: null, ariaLabel: t.code.editor })
  // The box for a new name hangs there too, where the editor hears no keys.
  layer.addEventListener('keydown', event => {
    const command = { Enter: 'acceptRenameInput', Escape: 'cancelRenameInput' }[event.key]
    if (command === undefined || event.isComposing || !(event.target as HTMLElement).classList.contains('rename-input')) return
    event.preventDefault()
    event.stopPropagation()
    editor.trigger('queue-tea', command, null)
  })
  const views = new Map<string, monaco.editor.ICodeEditorViewState>()
  let path: string | null = null
  const keepPlace = () => {
    const state = editor.saveViewState()
    if (path !== null && state !== null) views.set(path, state)
  }
  const linesAt = (model: monaco.editor.ITextModel, from: number, to: number): monaco.Range =>
    to < model.getLineCount() ? new monaco.Range(from, 1, to + 1, 1) : new monaco.Range(from, 1, to, model.getLineMaxColumn(to))
  const LF = monaco.editor.EndOfLinePreference.LF
  const picked = (): Picked | null => {
    const [model, at] = [editor.getModel(), editor.getSelection()]
    if (model === null || at === null || path === null || editor.getOption(monaco.editor.EditorOption.readOnly)) return null
    // A selection that ends before a line's first letter doesn't mean that line.
    const to = at.endColumn === 1 && at.endLineNumber > at.startLineNumber ? at.endLineNumber - 1 : at.endLineNumber
    const lines = linesAt(model, at.startLineNumber, to)
    const end = model.getFullModelRange()

    return {
      path, from: at.startLineNumber, to, text: model.getValueInRange(lines, LF),
      before: model.getValueInRange(new monaco.Range(1, 1, lines.startLineNumber, 1), LF),
      after: model.getValueInRange(new monaco.Range(lines.endLineNumber, lines.endColumn, end.endLineNumber, end.endColumn), LF),
    }
  }
  // Where the picked lines are now: typing above them may have moved them.
  const placeNow = (model: monaco.editor.ITextModel, { from, to, text }: Picked): monaco.Range | null => {
    if (to <= model.getLineCount()) {
      const same = linesAt(model, from, to)
      if (model.getValueInRange(same, LF) === text) return same
    }
    const found = text.trim() === '' ? [] : model.findMatches(text, false, false, true, null, false, 2)

    return found.length === 1 ? found[0]!.range : null
  }
  const stops: monaco.IDisposable[] = [
    editor.onDidChangeModelContent(() => {
      const model = editor.getModel()
      if (model !== null && !putting.has(model) && path !== null) on.onEdit(path, `${marks.get(model) ?? ''}${model.getValue()}`)
    }),
    editor.onDidChangeCursorPosition(event => on.onCursor(event.position.lineNumber, event.position.column)),
    editor.onDidFocusEditorText(on.onFocus),
    editor.addAction({ id: 'queue-tea.save', label: t.code.save, keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS], run: () => { if (path !== null) on.onSave(path) } }),
    editor.addAction({ id: 'queue-tea.change', label: t.code.changeOpen, contextMenuGroupId: '1_modification', keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyI], run: () => { const lines = picked(); if (lines !== null) on.onAsk(lines) } }),
    monaco.editor.registerEditorOpener({
      openCodeEditor: (source, uri, at) => {
        const to = source === editor ? pathFrom(place, uri) : null
        if (to === null) return false
        const spot = at === undefined ? { lineNumber: 1, column: 1 } : 'lineNumber' in at ? at : { lineNumber: at.startLineNumber, column: at.startColumn }
        on.onGoTo(to, spot.lineNumber, spot.column)

        return true
      },
    }),
  ]
  const watch = new MutationObserver(() => wearTheme(box))
  const root = box.closest('.rm')
  if (root !== null) watch.observe(root, { attributes: true, attributeFilter: ['class'] })

  return {
    show: doc => {
      const model = modelOf(place, doc)
      if (editor.getModel() !== model) {
        keepPlace()
        path = doc.path
        editor.setModel(model)
        editor.restoreViewState(views.get(doc.path) ?? leftAt.get(uriOf(place, doc.path).toString()) ?? null)
        // A file that comes to the front moves no cursor, so it is said here.
        const at = editor.getPosition()
        if (at !== null) on.onCursor(at.lineNumber, at.column)
      }
      // Prose is read whole. A line of code keeps its shape.
      editor.updateOptions({ readOnly: doc.isReadOnly, wordWrap: doc.language === 'markdown' || doc.language === 'plaintext' ? 'on' : 'off' })
    },
    reveal: (line, column) => {
      editor.setPosition({ lineNumber: line, column })
      editor.revealPositionInCenterIfOutsideViewport({ lineNumber: line, column })
      editor.focus()
    },
    format: async () => {
      await editor.getAction('editor.action.formatDocument')?.run()
    },
    picked,
    replace: (lines, text) => {
      const model = editor.getModel()
      const place = model === null || path !== lines.path ? null : placeNow(model, lines)
      if (place === null) return false
      // A step of its own, so one undo takes it back.
      editor.pushUndoStop()
      editor.executeEdits('queue-tea.change', [{ range: place, text }])
      editor.pushUndoStop()
      editor.focus()

      return true
    },
    focus: () => editor.focus(),
    dispose: () => {
      keepPlace()
      for (const [one, state] of views) {
        const uri = uriOf(place, one)
        // One that was closed meanwhile starts anew.
        if (monaco.editor.getModel(uri) !== null) leftAt.set(uri.toString(), state)
      }
      watch.disconnect()
      askers.delete(asker)
      stops.forEach(stop => stop.dispose())
      editor.dispose()
      layer.remove()
    },
  }
}

const SIDE_BY_SIDE_FROM_PX = 760

// A file before and after. Lines that didn't change are folded away.
export const makeDiff = (box: HTMLElement, sides: { before: string; after: string; language: string }): { dispose: () => void } => {
  wearTheme(box)
  const layer = makeLayer()
  const editor = monaco.editor.createDiffEditor(box, { ...LOOK, overflowWidgetsDomNode: layer, readOnly: true, originalEditable: false, renderSideBySide: true, useInlineViewWhenSpaceIsLimited: true, renderSideBySideInlineBreakpoint: SIDE_BY_SIDE_FROM_PX, hideUnchangedRegions: { enabled: true }, renderOverviewRuler: false })
  const original = monaco.editor.createModel(sides.before, sides.language)
  const modified = monaco.editor.createModel(sides.after, sides.language)
  editor.setModel({ original, modified })

  return {
    dispose: () => {
      editor.dispose()
      original.dispose()
      modified.dispose()
      layer.remove()
    },
  }
}
