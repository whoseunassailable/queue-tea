import { useEffect, useRef, useState } from 'preact/hooks'

import type { TerminalInfo } from '../../../../../shared/terminal'
import { Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import type { Screen } from '../../data/xterm_screen'
import type { TerminalScreens } from '../state_management/terminal_screens'

// One terminal on screen: its drawing moves in here, and out again whole when
// another one is picked. focusKey: above 0, it asks for the keyboard, and
// onFocused says it was given, so drawing it again later doesn't take it.
export const TerminalView = ({ terminal, screens, focusKey, onFocused }: { terminal: TerminalInfo; screens: TerminalScreens; focusKey: number; onFocused: () => void }) => {
  const box = useRef<HTMLDivElement>(null)
  const [drawn, setDrawn] = useState<Screen | null>(null)
  const [isFailed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let isHere = true
    let watch: ResizeObserver | null = null
    screens.screenOf(terminal).then(screen => {
      if (!isHere || box.current === null) return
      screen.attach(box.current)
      screen.fit()
      setDrawn(screen)
      if (typeof ResizeObserver === 'undefined') return
      watch = new ResizeObserver(() => screen.fit())
      watch.observe(box.current)
    }).catch(() => isHere && setFailed(true))

    return () => {
      isHere = false
      watch?.disconnect()
      setDrawn(null)
    }
  }, [terminal.id, screens, tries])
  useEffect(() => {
    if (focusKey === 0 || drawn === null) return
    drawn.focus()
    onFocused()
  }, [drawn, focusKey])
  if (isFailed) {
    return (
      <Failed
        message={t.dock.drawFailed}
        onRetry={() => {
          setFailed(false)
          setTries(tries + 1)
        }}
      />
    )
  }

  return <div ref={box} class="term-box" />
}
