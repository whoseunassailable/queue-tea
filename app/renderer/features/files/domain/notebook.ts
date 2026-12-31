import { shownText } from './terminal_text'

export type Output =
  | { kind: 'text'; text: string; isError: boolean }
  | { kind: 'image'; mime: 'image/png' | 'image/jpeg'; data: string }
  | { kind: 'other'; mimes: string[] }

export type NotebookCell = {
  index: number
  kind: 'code' | 'markdown' | 'raw'
  source: string
  count: number | null
  outputs: Output[]
}

export type Notebook = { language: string; cells: NotebookCell[] }

export type NotebookRead =
  | { ok: true; notebook: Notebook }
  | { ok: false; why: 'notJson' | 'notNotebook' | 'oldVersion' }

export const readNotebook = (text: string): NotebookRead => {
  const parsed = (() => {
    try {
      return JSON.parse(text)
    } catch {
      return undefined
    }
  })()
  if (parsed === undefined) return { ok: false, why: 'notJson' }
  if (typeof parsed !== 'object' || parsed === null) return { ok: false, why: 'notNotebook' }
  const root = parsed as Record<string, unknown>
  const nbformat = root['nbformat']
  const cellsVal = root['cells']
  if (typeof nbformat !== 'number') return { ok: false, why: 'notNotebook' }
  if (nbformat < 4) return { ok: false, why: 'oldVersion' }
  if (!Array.isArray(cellsVal)) return { ok: false, why: 'notNotebook' }

  const language = (() => {
    const meta = root['metadata'] as Record<string, unknown> | undefined
    if (!meta) return 'python'
    const li = meta['language_info'] as Record<string, unknown> | undefined
    if (li) {
      const name = li['name'] as string | undefined
      if (typeof name === 'string' && name !== '') return name
    }
    const ks = meta['kernelspec'] as Record<string, unknown> | undefined
    if (ks) {
      const lk = ks['language'] as string | undefined
      if (typeof lk === 'string' && lk !== '') return lk
    }
    return 'python'
  })()

  const toOutput = (oFlat: unknown): Output => {
    if (!oFlat || typeof oFlat !== 'object') return { kind: 'other', mimes: [] }
    const ob = oFlat as Record<string, unknown>
    const outType = ob['output_type'] as string | undefined
    if (outType === 'stream') {
      const txt =
        (() => {
          const t = ob['text']
          if (typeof t === 'string') return t
          if (Array.isArray(t) && t.every(ev => typeof ev === 'string')) return t.join('')
          return ''
        })()
      return { kind: 'text', text: shownText(txt), isError: ob['name'] === 'stderr' }
    }
    if (outType === 'error') {
      const trail = ob['traceback']
      let txt: string
      if (Array.isArray(trail) && trail.every(ev => typeof ev === 'string')) {
        txt = trail.join('\n')
      } else {
        const en = ob['ename'] as string | undefined
        const ev = ob['evalue'] as string | undefined
        if (typeof en === 'string' && typeof ev === 'string') txt = `${en}: ${ev}`
        else txt = ''
      }
      return { kind: 'text', text: shownText(txt), isError: true }
    }
    if (outType === 'display_data' || outType === 'execute_result') {
      const d = ob['data'] as Record<string, unknown> | undefined
      if (!d) return { kind: 'other', mimes: [] }
      const dm = d as Record<string, unknown>
      const extractImage = (
        spec: unknown,
        mime: 'image/png' | 'image/jpeg'
      ): Output | undefined => {
        if (spec === undefined || spec === null) return undefined
        const val =
          typeof spec === 'string'
            ? spec
            : Array.isArray(spec) &&
              spec.every(ev => typeof ev === 'string')
            ? spec.join('')
            : ''
        const cleaned = typeof val === 'string' ? val.replace(/\n/g, '') : ''
        return { kind: 'image', mime, data: cleaned }
      }
      const png = extractImage(dm['image/png'], 'image/png')
      if (png) return png
      const jpeg = extractImage(dm['image/jpeg'], 'image/jpeg')
      if (jpeg) return jpeg
      const txtVal = dm['text/plain']
      if (txtVal !== undefined) {
        const val =
          typeof txtVal === 'string'
            ? txtVal
            : Array.isArray(txtVal) &&
              txtVal.every(ev => typeof ev === 'string')
            ? txtVal.join('')
            : ''
        return { kind: 'text', text: shownText(val), isError: false }
      }
      const mimes = Object.keys(dm).sort()
      return { kind: 'other', mimes }
    }
    return { kind: 'other', mimes: [] }
  }

  const notebookCells = (cellsVal as unknown[]).map<NotebookCell>((cell, idx) => {
    if (!cell || typeof cell !== 'object') {
      return { index: idx, kind: 'raw', source: '', count: null, outputs: [] }
    }
    const c = cell as Record<string, unknown>
    const cellType = c['cell_type'] as string | undefined
    const kind =
      cellType === 'code' || cellType === 'markdown' || cellType === 'raw'
        ? (cellType as 'code' | 'markdown' | 'raw')
        : 'raw'
    const source =
      (() => {
        const s = c['source']
        if (typeof s === 'string') return s
        if (Array.isArray(s) && s.every(ev => typeof ev === 'string')) return s.join('')
        return ''
      })()
    const count =
      (() => {
        const cval = c['execution_count']
        return typeof cval === 'number' ? cval : null
      })()
    const outputs =
      kind !== 'code'
        ? []
        : (() => {
            const o = c['outputs']
            if (!Array.isArray(o)) return []
            const outs = o as unknown[]
            return outs.map(oFlat => toOutput(oFlat))
          })()
    return { index: idx, kind, source, count, outputs }
  })

  return { ok: true, notebook: { language, cells: notebookCells } }
}

const indentOf = (txt: string): number => {
  const nl = txt.indexOf('\n')
  if (nl === -1) return 0
  let i = nl + 1
  while (i < txt.length && txt[i] === ' ') i++
  return i - nl - 1
}

const mayNl = (txt: string): boolean => txt.endsWith('\n')

const serialize = (obj: unknown, indent: number, nl: boolean): string => {
  const base = JSON.stringify(obj, null, indent)
  return nl ? base + '\n' : base
}

const getSourceLines = (src: string): string[] => {
  if (src === '') return []
  const parts = src.split('\n')
  const res: string[] = []
  for (const [i, part] of parts.entries()) {
    if (i === parts.length - 1) {
      if (!src.endsWith('\n')) res.push(part)
    } else res.push(part + '\n')
  }
  return res
}

const currentSourceString = (cellSrc: unknown): string => {
  if (Array.isArray(cellSrc)) return cellSrc.join('')
  return typeof cellSrc === 'string' ? cellSrc : ''
}

export const withSource = (text: string, idx: number, source: string) => {
  const rn = readNotebook(text)
  if (!rn.ok) return text
  const parsed = (() => {
    try {
      return JSON.parse(text)
    } catch {
      return undefined
    }
  })()
  if (parsed === undefined) return text
  const root = parsed as Record<string, unknown>
  if (!Array.isArray(root['cells'])) return text
  const cells = root['cells'] as unknown[]
  if (idx < 0 || idx >= cells.length) return text
  const cell = cells[idx] as Record<string, unknown> | null
  if (!cell || typeof cell !== 'object') return text
  const cur = currentSourceString(cell['source'])
  if (cur === source) return text
  const newSrc = getSourceLines(source)
  cell['source'] = newSrc
  if (cell['cell_type'] === 'code') {
    cell['execution_count'] = null
    cell['outputs'] = []
  }
  const indent = indentOf(text) || 1
  const nl = mayNl(text)
  return serialize(root, indent, nl)
}

export const withNewCell = (
  text: string,
  after: number,
  kind: 'code' | 'markdown',
  id: string
) => {
  const rn = readNotebook(text)
  if (!rn.ok) return text
  const parsed = (() => {
    try {
      return JSON.parse(text)
    } catch {
      return undefined
    }
  })()
  if (parsed === undefined) return text
  const root = parsed as Record<string, unknown>
  if (!Array.isArray(root['cells'])) return text
  const cells = root['cells'] as unknown[]
  if (after < -1 || after >= cells.length) return text
  const nbformat = root['nbformat'] as number | undefined
  const nbformatMinor = root['nbformat_minor'] as number | undefined
  const writeId =
    (typeof nbformat === 'number' && nbformat > 4) ||
    (typeof nbformatMinor === 'number' && nbformatMinor >= 5)
  const newCell: Record<string, unknown> = {}
  newCell['cell_type'] = kind
  if (kind === 'code') newCell['execution_count'] = null
  if (writeId) newCell['id'] = id
  newCell['metadata'] = {}
  if (kind === 'code') newCell['outputs'] = []
  newCell['source'] = []

  cells.splice(after + 1, 0, newCell)
  root['cells'] = cells
  const indent = indentOf(text) || 1
  const nl = mayNl(text)
  return serialize(root, indent, nl)
}

export const withoutCell = (text: string, idx: number) => {
  const rn = readNotebook(text)
  if (!rn.ok) return text
  const parsed = (() => {
    try {
      return JSON.parse(text)
    } catch {
      return undefined
    }
  })()
  if (parsed === undefined) return text
  const root = parsed as Record<string, unknown>
  if (!Array.isArray(root['cells'])) return text
  const cells = root['cells'] as unknown[]
  if (idx < 0 || idx >= cells.length) return text
  cells.splice(idx, 1)
  root['cells'] = cells
  const indent = indentOf(text) || 1
  const nl = mayNl(text)
  return serialize(root, indent, nl)
}
