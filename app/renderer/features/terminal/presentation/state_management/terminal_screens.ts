import type { EngineApi } from '../../../../../shared/engine_api'
import type { TerminalInfo, TerminalPiece } from '../../../../../shared/terminal'
import { ask } from '../../../../core/api/engine_client'
import type { Screen, ScreenEvents } from '../../data/xterm_screen'

export type MakeScreen = (name: string, on: ScreenEvents) => Promise<Screen>
type Held = { screen: Screen; next: number; isCatchingUp: boolean; isBehind: boolean }

const loadScreen: MakeScreen = async (name, on) => (await import('../../data/xterm_screen')).makeScreen(name, on)

// Every terminal's drawing, kept for as long as the terminal is there, so a
// page that comes back shows it as it was. Pieces are numbered: one that is
// missing, after a reload or a slow start, is asked for again.
export const terminalScreens = (engine: EngineApi, onProblem: (message: string) => void, make: MakeScreen = loadScreen) => {
  const all = new Map<string, Promise<Held>>()

  const say = async (call: Parameters<typeof ask<null>>[1]) => {
    const answer = await ask(engine, call)
    if (!answer.ok) onProblem(answer.message)
  }

  const catchUp = async (id: string, held: Held): Promise<void> => {
    if (held.isCatchingUp) {
      held.isBehind = true

      return
    }
    held.isCatchingUp = true
    const answer = await ask(engine, () => engine.readTerminal(id, held.next))
    held.isCatchingUp = false
    // One that closed meanwhile has nothing left to say.
    if (!answer.ok) return
    if (answer.data.isCut) held.screen.reset()
    held.screen.write(answer.data.text)
    held.next = answer.data.next
    if (!held.isBehind) return
    held.isBehind = false
    await catchUp(id, held)
  }

  const start = async ({ id, name }: Pick<TerminalInfo, 'id' | 'name'>): Promise<Held> => {
    const screen = await make(name, {
      onType: text => void say(() => engine.typeInTerminal(id, text)),
      onSize: (columns, rows) => void ask(engine, () => engine.sizeTerminal(id, columns, rows)),
      onCopy: text => void say(() => engine.copyText(text)),
      onLink: url => void say(() => engine.openLink(url)),
    })
    const held: Held = { screen, next: 0, isCatchingUp: false, isBehind: false }
    await catchUp(id, held)

    return held
  }

  const screenOf = async (terminal: Pick<TerminalInfo, 'id' | 'name'>): Promise<Screen> => {
    const known = all.get(terminal.id)
    if (known !== undefined) return (await known).screen
    const starting = start(terminal)
    all.set(terminal.id, starting)
    // A drawing that couldn't load is tried again next time.
    starting.catch(() => all.delete(terminal.id))

    return (await starting).screen
  }

  const print = async (piece: TerminalPiece) => {
    const held = await all.get(piece.id)?.catch(() => undefined)
    if (held === undefined || piece.seq < held.next) return
    if (piece.seq > held.next || held.isCatchingUp) return catchUp(piece.id, held)
    held.screen.write(piece.text)
    held.next = piece.seq + 1
  }

  // Lets go of the drawings of terminals that are closed.
  const keep = (terminals: readonly TerminalInfo[]) => {
    for (const [id, held] of all) {
      if (terminals.some(terminal => terminal.id === id)) continue
      all.delete(id)
      void held.then(({ screen }) => screen.dispose()).catch(() => {})
    }
  }

  return { screenOf, print, keep }
}

export type TerminalScreens = ReturnType<typeof terminalScreens>
