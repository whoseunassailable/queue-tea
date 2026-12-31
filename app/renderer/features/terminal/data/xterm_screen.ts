import type { Terminal } from '@xterm/xterm'

// One terminal's drawing. It outlives the page that shows it: the element
// moves in and out of the page, and the text in it stays.
export type Screen = {
  attach: (to: HTMLElement) => void
  write: (text: string) => void
  // Starts over, for output that had to be read again from the beginning.
  reset: () => void
  focus: () => void
  // Fits the text to the room there is, and says how much that is now.
  fit: () => { columns: number; rows: number } | null
  dispose: () => void
}
export type ScreenEvents = { onType: (text: string) => void; onSize: (columns: number, rows: number) => void; onCopy: (text: string) => void; onLink: (url: string) => void }

// Always dark, in every sky: programs pick their colours for a dark terminal.
const COLOURS = {
  background: '#0F1719', foreground: '#E9E4D6', cursor: '#E8B04B', cursorAccent: '#0F1719', selectionBackground: 'rgba(232,176,75,.35)',
  black: '#22302F', red: '#F08C7C', green: '#7FD3A8', yellow: '#EFC46C', blue: '#82B6EA', magenta: '#CFA3DF', cyan: '#74CFCB', white: '#DAD4C4',
  brightBlack: '#7F8F8B', brightRed: '#FFAB9D', brightGreen: '#A2E8C3', brightYellow: '#FFD98C', brightBlue: '#A9D0FA', brightMagenta: '#E3C0EF', brightCyan: '#9CE8E4', brightWhite: '#FFFDF6',
}
const FONT = "'Cascadia Mono', 'SF Mono', Menlo, Consolas, ui-monospace, monospace"
const SCROLL_LINES = 10_000
// Shift+Enter: a new line in Claude Code and Codex, which a plain terminal can't say.
const NEW_LINE = '\u001b\r'

const isPlain = (event: KeyboardEvent) => event.ctrlKey && !event.altKey && !event.metaKey

// The keys the window answers before the program in the terminal: copying what
// is selected and pasting, as every terminal on Windows does, and Shift+Enter.
// true hands the key on to the program.
const keysOf = (terminal: Terminal, on: ScreenEvents) => (event: KeyboardEvent): boolean => {
  if (event.type !== 'keydown') return true
  const key = event.key.toLowerCase()
  if (key === 'enter' && event.shiftKey) {
    event.preventDefault()
    on.onType(NEW_LINE)

    return false
  }
  if (isPlain(event) && key === 'c' && terminal.hasSelection()) {
    event.preventDefault()
    on.onCopy(terminal.getSelection())
    terminal.clearSelection()

    return false
  }

  // The browser's own paste follows, which the terminal hears as text.
  return !(isPlain(event) && key === 'v')
}

export const makeScreen = async (name: string, on: ScreenEvents): Promise<Screen> => {
  const [{ Terminal }, { FitAddon }, { WebLinksAddon }] = await Promise.all([import('@xterm/xterm'), import('@xterm/addon-fit'), import('@xterm/addon-web-links'), import('@xterm/xterm/css/xterm.css')])
  const terminal = new Terminal({ fontFamily: FONT, fontSize: 13, lineHeight: 1.15, scrollback: SCROLL_LINES, theme: COLOURS, cursorBlink: false, allowProposedApi: false, minimumContrastRatio: 4.5, screenReaderMode: false })
  const fitting = new FitAddon()
  terminal.loadAddon(fitting)
  terminal.loadAddon(new WebLinksAddon((_, url) => on.onLink(url)))
  terminal.attachCustomKeyEventHandler(keysOf(terminal, on))
  terminal.onData(on.onType)
  terminal.onResize(({ cols, rows }) => on.onSize(cols, rows))
  const box = document.createElement('div')
  box.className = 'term-screen'
  let isOpen = false

  return {
    attach: to => {
      to.replaceChildren(box)
      if (isOpen) return
      isOpen = true
      terminal.open(box)
      terminal.textarea?.setAttribute('aria-label', name)
    },
    write: text => terminal.write(text),
    reset: () => terminal.reset(),
    focus: () => terminal.focus(),
    fit: () => {
      const size = fitting.proposeDimensions()
      if (size === undefined || !Number.isFinite(size.cols) || !Number.isFinite(size.rows)) return null
      fitting.fit()

      return { columns: terminal.cols, rows: terminal.rows }
    },
    dispose: () => terminal.dispose(),
  }
}
