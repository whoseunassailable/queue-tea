import { mendDiagram } from './mend_diagram'

// A Mermaid diagram as a picture. Mermaid draws it from the text alone, and it
// is shown as an image, where nothing in it can run, follow a link or fetch.

export type Drawn = { isDrawn: true; src: string; width: number; height: number } | { isDrawn: false; line: number | null; why: string }

const KEPT = 40
const MOST_CHARS = 100_000
// A font every system has: a picture can't use the app's own.
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif"

const kept = new Map<string, Promise<Drawn>>()
let loading: Promise<typeof import('mermaid')> | null = null
// Loaded with the first diagram, since most pages have none.
const load = () => {
  loading ??= import('mermaid').then(found => {
    found.default.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', fontFamily: FONT })

    return found
  })
  loading.catch(() => { loading = null })

  return loading
}

// What the writer of the diagram can put right: the first sentence of what
// Mermaid says, and the line it is about.
const problemOf = (err: unknown): Extract<Drawn, { isDrawn: false }> => {
  const { code, message } = err as { code?: unknown; message?: unknown }
  const first = (typeof message === 'string' ? message : '').split('\n')[0] ?? ''
  const at = /^Error at line (\d+), column \d+: (.+)$/.exec(first)
  if (at !== null) return { isDrawn: false, line: Number(at[1]), why: at[2] ?? '' }

  return { isDrawn: false, line: null, why: code === 'UNSUPPORTED_DIAGRAM' ? 'kind' : code === 'LIMIT' ? 'large' : '' }
}

const drawOnce = async (text: string): Promise<Drawn> => {
  if (text.length > MOST_CHARS) return { isDrawn: false, line: null, why: 'large' }
  const { default: mermaid } = await load()
  try {
    const made = await mermaid.render('diagram', text)
    const [width, height] = [Math.ceil(made.width), Math.ceil(made.height)]
    // A size of its own, where Mermaid leaves that to the page. A picture from
    // another computer wouldn't be fetched in here, so its place stays empty.
    const svg = made.svg.replace('width="100%"', `width="${width}" height="${height}"`).replace(/<image\b[^>]*>/g, '')

    return { isDrawn: true, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width, height }
  } catch (err) {
    // A mistake in the diagram's own text, which the page shows beside it.
    return problemOf(err)
  }
}

// What can't be drawn is tried once more with its quotes put right. If that
// fails too, the page says what was wrong with the text as it stands.
const draw = async (text: string): Promise<Drawn> => {
  const first = await drawOnce(text)
  if (first.isDrawn || first.why === 'large') return first
  const mended = mendDiagram(text)
  if (mended === text) return first
  const second = await drawOnce(mended)

  return second.isDrawn ? second : first
}

export const drawDiagram = (text: string): Promise<Drawn> => {
  const known = kept.get(text)
  if (known !== undefined) return known
  const drawing = draw(text)
  kept.set(text, drawing)
  drawing.catch(() => kept.delete(text))
  for (const oldest of [...kept.keys()].slice(0, Math.max(0, kept.size - KEPT))) kept.delete(oldest)

  return drawing
}

// By what the block of code is called, or by how it begins when it has no name.
export const isDiagram = (language: string | undefined, text = ''): boolean =>
  /^(?:mermaid|mmd)(?:\s|$)/i.test(language ?? '') || ((language ?? '') === '' && /^\s*(?:(?:graph|flowchart)\s+(?:TB|TD|BT|RL|LR)\s*(?:;|\n)|sequenceDiagram\s*\n)/.test(text))
