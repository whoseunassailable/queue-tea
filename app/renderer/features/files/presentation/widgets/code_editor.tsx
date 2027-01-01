import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { Failed, Loading } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import type { EditorEvents, EditorScreen, Picked, Shown } from '../../data/monaco'
import { typeOf } from '../../domain/file_kind'
import { editorModule } from '../state_management/editor_module'
import type { Neighbour, Uses } from '../state_management/neighbours'
import { RewriteBox } from './rewrite_box'

export type Order = 'format' | 'change'
export type Spot = { path: string; line: number; column: number; key: number }
// onSpot: the place asked for is in view, so coming back to this tab later
// doesn't jump there again.
// neighbours: the files this one brings in, read again when it is saved.
// uses: the files that say a name.
type Props = { engine: EngineApi; place: Place; doc: Shown; spot: Spot | null; order: Order | null; onOrder: () => void; on: Omit<EditorEvents, 'onAsk' | 'onUses' | 'onTell'>; onSpot: () => void; savedAs: string | null; neighbours: () => Promise<Neighbour[]>; uses: (path: string, name: string) => Promise<Uses>; onProblem: (message: string) => void }

const LINKED = ['typescript', 'javascript']

// The editor for one pane. It stays while tabs change, so each file keeps its
// place and its undo steps.
export const CodeEditor = ({ engine, place, doc, spot, order, onOrder, on, onSpot, savedAs, neighbours, uses, onProblem }: Props) => {
  const box = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState<EditorScreen | null>(null)
  const [isFailed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [asking, setAsking] = useState<Picked | null>(null)
  const heard = useRef({ ...on, uses, onProblem })
  heard.current = { ...on, uses, onProblem }
  useEffect(() => {
    let isHere = true
    let made: EditorScreen | null = null
    editorModule().then(({ makeEditor }) => {
      if (!isHere || box.current === null) return
      made = makeEditor(box.current, place, {
        onEdit: (path, text) => heard.current.onEdit(path, text),
        onSave: path => heard.current.onSave(path),
        onCursor: (line, column) => heard.current.onCursor(line, column),
        onGoTo: (path, line, column) => heard.current.onGoTo(path, line, column),
        onFocus: () => heard.current.onFocus(),
        onAsk: setAsking,
        onTell: message => heard.current.onProblem(message),
        onUses: async (path, name) => {
          const { files, isAll } = await heard.current.uses(path, name)

          return { files: files.map(one => ({ ...one, language: typeOf(one.path).language })), isAll }
        },
      })
      setScreen(made)
    }).catch(() => isHere && setFailed(true))

    return () => {
      isHere = false
      made?.dispose()
      setScreen(null)
    }
  }, [place.realm, place.questId, tries])
  useLayoutEffect(() => screen?.show(doc), [screen, doc.path, doc.rev, doc.language, doc.isReadOnly])
  useEffect(() => {
    if (spot === null || spot.path !== doc.path || screen === null) return
    screen.reveal(spot.line, spot.column)
    onSpot()
  }, [screen, spot?.key, doc.path])
  useEffect(() => {
    if (screen === null || !LINKED.includes(doc.language)) return
    let isHere = true
    void Promise.all([editorModule(), neighbours()]).then(([{ learnFile }, found]) => {
      if (isHere) for (const { path, text } of found) learnFile(place, path, text, typeOf(path).language)
    }, () => {
      // Without them the editor still edits; only go to definition ends at this file.
    })

    return () => {
      isHere = false
    }
  }, [screen, doc.path, savedAs])
  useEffect(() => {
    if (order === null || screen === null) return
    if (order === 'format') void screen.format()
    else setAsking(screen.picked())
    onOrder()
  }, [order, screen])
  // Another file came to the front: its lines aren't the ones asked about.
  useEffect(() => () => setAsking(null), [doc.path, place.realm, place.questId])
  if (isFailed) return <Failed message={t.code.editorFailed} onRetry={() => { setFailed(false); setTries(tries + 1) }} />

  return (
    <div class="fl-code">
      {screen === null && <Loading line={t.code.openingEditor} />}
      <div class="fl-monaco" ref={box} />
      {asking !== null && screen !== null && (
        <RewriteBox key={`${asking.path}:${asking.from}:${asking.to}`} engine={engine} place={place} picked={asking} onUse={text => screen.replace(asking, text)} onClose={() => { setAsking(null); screen.focus() }} />
      )}
    </div>
  )
}
