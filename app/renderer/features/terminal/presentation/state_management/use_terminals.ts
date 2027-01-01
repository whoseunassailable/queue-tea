import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { TerminalAsk, TerminalInfo } from '../../../../../shared/terminal'
import { ask } from '../../../../core/api/engine_client'
import type { Load } from '../../../workspace/state_management/workspace_store'
import { tabsOf } from '../../domain/dock'
import { joined, ONE, pickedIn, shownIn, splitWith } from '../../domain/split'
import type { Split } from '../../domain/split'
import { terminalScreens } from './terminal_screens'
import type { TerminalScreens } from './terminal_screens'

export type Terminals = {
  load: Load<TerminalInfo[]>
  screens: TerminalScreens
  // What each realm shows: one terminal, or two side by side.
  splits: Readonly<Record<string, Split>>
  pick: (realm: string, id: string) => void
  retry: () => void
  // isBeside: next to the one in front, not in its place.
  open: (realm: string, wanted: TerminalAsk, isBeside?: boolean) => Promise<boolean>
  // Back to one on screen; the other stays open as a tab.
  join: (realm: string) => void
  // What still runs in it when it wasn't closed; null once it's gone.
  close: (id: string, isSure: boolean) => Promise<string[] | null>
}

// The app's terminals. Held by the app, not by a page, so their drawings
// outlive the page that shows them.
export const useTerminals = (engine: EngineApi, onProblem: (message: string) => void, onShown: (terminal: TerminalInfo) => void): Terminals => {
  const [load, setLoad] = useState<Load<TerminalInfo[]>>({ status: 'loading' })
  const [splits, setSplits] = useState<Record<string, Split>>({})
  const known = useRef<TerminalInfo[]>([])
  // How often main has said the list; a read that began before is older.
  const said = useRef(0)
  const heard = useRef({ onProblem, onShown })
  heard.current = { onProblem, onShown }
  const screens = useMemo(() => terminalScreens(engine, message => heard.current.onProblem(message)), [engine])
  const change = (realm: string, next: (was: Split, ids: string[]) => Split, more: string[] = []) =>
    setSplits(was => ({ ...was, [realm]: next(was[realm] ?? ONE, [...new Set([...tabsOf(known.current, realm).map(one => one.id), ...more])]) }))
  // A new terminal is picked before the list that holds it has come.
  const pick = (realm: string, id: string) => change(realm, (was, ids) => pickedIn(was, ids, id), [id])
  // Beside what was on screen before it came: the newest is shown by itself
  // when none was picked, and that would be this one.
  const beside = (realm: string, id: string) => change(realm, (was, ids) => splitWith(shownIn(was, ids.filter(one => one !== id)), ids, id), [id])
  const adopt = (terminals: TerminalInfo[]) => {
    known.current = terminals
    screens.keep(terminals)
    setLoad({ status: 'ready', data: terminals })
  }
  const read = async () => {
    const before = said.current
    const answer = await ask(engine, () => engine.readTerminals())
    if (said.current !== before) return
    if (answer.ok) adopt(answer.data)
    else setLoad({ status: 'failed', message: answer.message })
  }

  useEffect(() => {
    const stops = [
      engine.onTerminals(terminals => {
        said.current += 1
        adopt(terminals)
      }),
      engine.onTerminalPiece(piece => void screens.print(piece)),
      engine.onTerminalShown(terminal => {
        pick(terminal.realm, terminal.id)
        heard.current.onShown(terminal)
      }),
    ]
    void read()

    return () => stops.forEach(stop => stop())
  }, [engine, screens])

  return {
    load,
    screens,
    splits,
    pick,
    retry: () => {
      setLoad({ status: 'loading' })
      void read()
    },
    join: realm => change(realm, joined),
    open: async (realm, wanted, isBeside = false) => {
      const answer = await ask(engine, () => engine.openTerminal(realm, wanted))
      if (answer.ok && isBeside) beside(realm, answer.data.id)
      else if (answer.ok) pick(realm, answer.data.id)
      else onProblem(answer.message)

      return answer.ok
    },
    close: async (id, isSure) => {
      const answer = await ask(engine, () => engine.closeTerminal(id, isSure))
      if (!answer.ok) {
        onProblem(answer.message)

        return null
      }

      return answer.data.kind === 'busy' ? answer.data.running : null
    },
  }
}
