import type { KernelPiece } from '../../../../shared/kernel'

export type { KernelPiece }
// ids holds, for each output, the display id it came with.
export type Outputs = { list: Record<string, unknown>[]; ids: (string | null)[]; isClearing: boolean }

export const NO_OUTPUTS: Outputs = {
  list: [],
  ids: [],
  isClearing: false
}

const processStream = (
  oldLines: string[],
  pieceText: string
): string[] => {
  const combined = oldLines.join('') + pieceText
  const result: string[] = []
  let buffer = ''
  let i = 0
  while (i < combined.length) {
    const c = combined[i]
    if (c === '\r') {
      if (i + 1 < combined.length && combined[i + 1] === '\n') {
        result.push(buffer + '\n')
        buffer = ''
        i += 2
        continue
      }
      if (i + 1 < combined.length && combined[i + 1] === '\r') {
        i += 1
        continue
      }
      if (i + 1 === combined.length) {
        buffer += '\r'
        i += 1
        continue
      }
      buffer = ''
      i += 1
      continue
    }
    if (c === '\n') {
      result.push(buffer + '\n')
      buffer = ''
      i += 1
      continue
    }
    buffer += c
    i += 1
  }
  if (buffer !== '') result.push(buffer)
  return result
}

export const heard = (
  from: Outputs,
  piece: KernelPiece
): Outputs => {
  if (piece.kind === 'clear') {
    if (piece.wait) return { list: from.list, ids: from.ids, isClearing: true }
    return { list: [], ids: [], isClearing: false }
  }
  if (piece.kind === 'stream' && piece.text === '') return from
  const outputs: Outputs = {
    list: [...from.list],
    ids: [...from.ids],
    isClearing: from.isClearing
  }
  if (from.isClearing) {
    if (
      piece.kind === 'stream' &&
      piece.text !== '' &&
      outputs.list.length === from.list.length &&
      outputs.ids.length === from.ids.length
    ) {
      outputs.list = []
      outputs.ids = []
      outputs.isClearing = false
    } else if (
      piece.kind === 'display' ||
      piece.kind === 'result' ||
      piece.kind === 'error'
    ) {
      outputs.list = []
      outputs.ids = []
      outputs.isClearing = false
    }
  }
  if (piece.kind === 'stream') {
    const { name, text } = piece
    const last = outputs.list[outputs.list.length - 1]
    if (
      outputs.list.length > 0 &&
      last?.output_type === 'stream' &&
      (last as Record<string, unknown>).name === name
    ) {
      const oldLast = last as Record<string, unknown>
      const oldLines = oldLast.text as string[]
      const newLines = processStream(oldLines, text)
      const newOutput = { ...oldLast, text: newLines }
      outputs.list[outputs.list.length - 1] = newOutput
    } else {
      const newLines = processStream([], text)
      outputs.list.push({
        output_type: 'stream',
        name,
        text: newLines
      })
      outputs.ids.push(null)
    }
  } else if (piece.kind === 'display') {
    outputs.list.push({
      output_type: 'display_data',
      data: piece.data,
      metadata: piece.metadata
    })
    outputs.ids.push(piece.id)
  } else if (piece.kind === 'result') {
    outputs.list.push({
      output_type: 'execute_result',
      data: piece.data,
      metadata: piece.metadata,
      execution_count: piece.count
    })
    outputs.ids.push(null)
  } else if (piece.kind === 'update') {
    for (let i = 0; i < outputs.ids.length; i++) {
      if (outputs.ids[i] === piece.id) {
        const out = outputs.list[i] as Record<string, unknown>
        outputs.list[i] = { ...out, data: piece.data, metadata: piece.metadata }
      }
    }
  } else if (piece.kind === 'error') {
    outputs.list.push({
      output_type: 'error',
      ename: piece.name,
      evalue: piece.value,
      traceback: piece.traceback
    })
    outputs.ids.push(null)
  }
  return outputs
}

export type RunCell = { id: string | null; index: number; source: string }

export const cellAt = (
  text: string,
  run: RunCell
): number | null => {
  let nb: unknown
  try {
    nb = JSON.parse(text)
  } catch {
    return null
  }
  if (!nb || typeof nb !== 'object') return null
  const nbObj = nb as Record<string, unknown>
  const cells = nbObj.cells
  if (!Array.isArray(cells)) return null
  const codeCells = cells
    .map((c, i) => {
      if (!c || typeof c !== 'object') return null
      const cell = c as Record<string, unknown>
      if (cell.cell_type === 'code') return { idx: i, cell }
      return null
    })
    .filter((x): x is { idx: number; cell: Record<string, unknown> } => !!x)
  const getId = (cell: Record<string, unknown>): string | undefined => {
    const id = cell.id
    if (typeof id === 'string') return id
  }
  const getSrc = (cell: Record<string, unknown>): string => {
    const s = cell.source
    if (Array.isArray(s)) return s.join('')
    if (typeof s === 'string') return s
    return ''
  }
  if (run.id !== null) {
    for (const { idx, cell } of codeCells) {
      if (getId(cell) === run.id) return idx
    }
    return null
  }
  if (run.index >= 0 && run.index < cells.length) {
    const c = cells[run.index]
    if (c && typeof c === 'object') {
      const cell = c as Record<string, unknown>
      if (cell.cell_type === 'code' && getSrc(cell) === run.source) return run.index
    }
  }
  const matches: number[] = []
  for (const { idx, cell } of codeCells) {
    if (getSrc(cell) === run.source) matches.push(idx)
  }
  return matches.length === 1 ? matches[0] ?? null : null
}

export const withOutputs = (
  text: string,
  index: number,
  list: readonly Record<string, unknown>[],
  count: number | null
): string => {
  let nb: unknown
  try {
    nb = JSON.parse(text)
  } catch {
    return text
  }
  if (!nb || typeof nb !== 'object') return text
  const nbObj = nb as Record<string, unknown>
  const cells = nbObj.cells
  if (!Array.isArray(cells)) return text
  if (index < 0 || index >= cells.length) return text
  const cell = cells[index]
  if (!cell || typeof cell !== 'object') return text
  const cellObj = cell as Record<string, unknown>
  if (cellObj.cell_type !== 'code') return text
  const entries: Array<[string, unknown]> = []
  for (const [k, v] of Object.entries(cellObj)) {
    entries.push([k, v])
  }
  entries.push(['outputs', list])
  entries.push(['execution_count', count])
  const newCell = Object.fromEntries(entries)
  cells[index] = newCell
  nbObj.cells = cells
  const determineIndent = (t: string): number => {
    const open = t.indexOf('{')
    if (open === -1) return 1
    let i = open + 1
    let spaces = 0
    while (i < t.length) {
      const c = t[i]
      if (c === '"') break
      if (c === ' ') spaces++
      i++
    }
    return Math.max(1, spaces)
  }
  const indent = determineIndent(text)
  let result = JSON.stringify(nbObj, null, indent)
  if (text.endsWith('\n') && !result.endsWith('\n')) result += '\n'
  return result
}
