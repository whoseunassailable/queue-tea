import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { t } from '../../l10n/en'
import { Dialog } from './dialog'
import { drawDiagram } from './draw_diagram'
import type { Drawn } from './draw_diagram'
import { Portal } from './portal'
import { Loading } from './states'
import './diagram.css'

type Picture = Extract<Drawn, { isDrawn: true }>
const STEP = 1.25
const LEAST = 0.1
const MOST = 8

// The picture over the whole window: it opens at the size that fits, and
// scrolls once it is larger than that.
const LargeDiagram = ({ drawn, onClose }: { drawn: Picture; onClose: () => void }) => {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const fit = () => {
    const { clientWidth, clientHeight } = box.current ?? { clientWidth: 0, clientHeight: 0 }
    if (clientWidth > 0 && clientHeight > 0) setScale(Math.min(clientWidth / drawn.width, clientHeight / drawn.height, 2))
  }
  useLayoutEffect(fit, [drawn])
  const by = (factor: number) => setScale(now => Math.min(MOST, Math.max(LEAST, now * factor)))

  return (
    <Portal>
      <Dialog title={t.diagram.title} isSheet closeLabel={t.diagram.close} onCancel={onClose} onSubmit={onClose}>
        <div class="dgm-tools" role="group" aria-label={t.diagram.size}>
          <button type="button" class="btn" aria-label={t.diagram.smaller} onClick={() => by(1 / STEP)}>−</button>
          <span aria-live="polite">{Math.round(scale * 100)} %</span>
          <button type="button" class="btn" aria-label={t.diagram.larger} onClick={() => by(STEP)}>+</button>
          <button type="button" class="btn" onClick={fit}>{t.diagram.fit}</button>
        </div>
        <div
          ref={box}
          class="dgm-large"
          tabIndex={0}
          role="group"
          aria-label={t.diagram.alt}
          onWheel={event => {
            if (!event.ctrlKey && !event.metaKey) return
            event.preventDefault()
            by(event.deltaY < 0 ? STEP : 1 / STEP)
          }}
        >
          <img src={drawn.src} alt={t.diagram.alt} width={Math.round(drawn.width * scale)} height={Math.round(drawn.height * scale)} />
        </div>
      </Dialog>
    </Portal>
  )
}

// A Mermaid diagram: its picture, with its text a press away. One with a
// mistake in it shows its text and says where the mistake is.
export const Diagram = ({ text }: { text: string }) => {
  const [drawn, setDrawn] = useState<Drawn | 'failed' | null>(null)
  const [isText, setText] = useState(false)
  const [isLarge, setLarge] = useState(false)
  useEffect(() => {
    let isHere = true
    // The last picture stays while the next is drawn, so typing doesn't flicker.
    drawDiagram(text).then(next => isHere && setDrawn(next), () => isHere && setDrawn('failed'))

    return () => { isHere = false }
  }, [text])
  const source = <pre class="dgm-text"><code>{text}</code></pre>
  if (drawn === null) return <div class="dgm"><Loading line={t.diagram.drawing} /></div>
  if (drawn === 'failed' || !drawn.isDrawn) {
    return (
      <div class="dgm">
        <p class="dgm-wrong">{drawn === 'failed' ? t.diagram.noDrawer : t.diagram.wrong(drawn.line, drawn.why)}</p>
        {source}
      </div>
    )
  }

  return (
    <figure class="dgm">
      {isText ? source : (
        <button type="button" class="dgm-picture" aria-label={t.diagram.open} title={t.diagram.open} onClick={() => setLarge(true)}>
          <img src={drawn.src} alt={t.diagram.alt} width={drawn.width} height={drawn.height} />
        </button>
      )}
      <figcaption>
        <button type="button" class="link-btn" onClick={() => setText(!isText)}>{isText ? t.diagram.showPicture : t.diagram.showText}</button>
      </figcaption>
      {isLarge && <LargeDiagram drawn={drawn} onClose={() => setLarge(false)} />}
    </figure>
  )
}
