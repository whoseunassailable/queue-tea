export type Cell = { text: string; start: number; end: number }
export type Table = { rows: Cell[][]; separator: ',' | '\t' | ';'; columns: number }

const isLineBreak = (ch: string) => ch === '\n' || ch === '\r'
const isSeparator = (ch: string, sep: ',' | '\t' | ';') => ch === sep

export const separatorOf = (path: string, text: string) =>
  (() => {
    const ext = path.slice(path.lastIndexOf('.')).toLowerCase()
    if (ext === '.tsv') return '\t'

    const firstLine = (() => {
      let end = text.length
      const idxN = text.indexOf('\n')
      const idxR = text.indexOf('\r')
      if (idxN !== -1) end = Math.min(end, idxN)
      if (idxR !== -1) end = Math.min(end, idxR)
      return text.slice(0, end)
    })()

    let comma = 0
    let semi = 0
    let inQuotes = false
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i]
      if (ch === '"') {
        if (i + 1 < firstLine.length && firstLine[i + 1] === '"') {
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (!inQuotes) {
        if (ch === ',') comma++
        else if (ch === ';') semi++
      }
    }
    return semi > comma ? ';' : ','
  })()

export const tableOf = (text: string, separator: ',' | '\t' | ';') =>
  (() => {
    const rows: Cell[][] = []
    let offset = 0
    let raw = text
    if (raw[0] === '\uFEFF') {
      offset = 1
      raw = raw.slice(1)
    }
    const rawLen = raw.length
    let pos = 0
    while (pos < rawLen) {
      const row: Cell[] = []
      const ch = raw.charAt(pos)
      if (isLineBreak(ch)) {
        const startPos = pos
        pos++
        if (ch === '\r' && pos < rawLen && raw.charAt(pos) === '\n') pos++
        row.push({
          text: '',
          start: startPos + offset,
          end: startPos + offset,
        })
        rows.push(row)
        continue
      }
      while (true) {
        const cellStart = pos
        let cellText = ''
        let cellEnd = pos
        if (raw.charAt(pos) === '"') {
          let rawPos = pos + 1
          let foundClosing = false
          while (rawPos < rawLen) {
            const cj = raw.charAt(rawPos)
            if (cj === '"') {
              if (rawPos + 1 < rawLen && raw.charAt(rawPos + 1) === '"') {
                rawPos += 2
                continue
              } else {
                foundClosing = true
                rawPos += 1
                break
              }
            }
            rawPos++
          }
          const innerEnd = foundClosing ? rawPos - 1 : rawLen
          const inner = raw.slice(pos + 1, innerEnd)
          const postStart = rawPos
          let t = postStart
          while (
            t < rawLen &&
            !isSeparator(raw.charAt(t), separator) &&
            !isLineBreak(raw.charAt(t))
          )
            t++
          cellText = inner.replace(/""/g, '"') + raw.slice(postStart, t)
          cellEnd = t
        } else {
          let t = pos
          while (
            t < rawLen &&
            !isSeparator(raw.charAt(t), separator) &&
            !isLineBreak(raw.charAt(t))
          )
            t++
          cellText = raw.slice(pos, t)
          cellEnd = t
        }
        row.push({
          text: cellText,
          start: cellStart + offset,
          end: cellEnd + offset,
        })
        pos = cellEnd
        if (pos >= rawLen) break
        const nextCh = raw.charAt(pos)
        if (isSeparator(nextCh, separator)) {
          pos++
          continue
        }
        if (isLineBreak(nextCh)) {
          pos++
          if (nextCh === '\r' && pos < rawLen && raw.charAt(pos) === '\n')
            pos++
          break
        }
      }
      rows.push(row)
    }
    let maxColumns = 0
    for (const r of rows) {
      if (r.length > maxColumns) maxColumns = r.length
    }
    return { rows, separator, columns: maxColumns }
  })()

const quoteIfNeeded = (value: string, sep: ',' | '\t' | ';') => {
  if (
    value.includes(sep) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r') ||
    value.startsWith(' ') ||
    value.endsWith(' ')
  )
    return '"' + value.replace(/"/g, '""') + '"'
  return value
}

export const withCell = (
  text: string,
  table: Table,
  row: number,
  column: number,
  value: string
) =>
  (() => {
    const r = table.rows[row]
    if (!r) return text
    const rowCells = r
    if (rowCells.length === 0) return text
    if (column >= rowCells.length) {
      const lastCell = rowCells[rowCells.length - 1]
      if (!lastCell) return text
      const valStr = quoteIfNeeded(value, table.separator)
      const pre = text.slice(0, lastCell.end)
      const post = text.slice(lastCell.end)
      const missing = column - (rowCells.length - 1)
      const missingSep = missing > 0 ? table.separator.repeat(missing) : ''
      return pre + missingSep + valStr + post
    }
    const cell = rowCells[column]
    if (!cell) return text
    if (cell.text === value) return text
    // A last line with nothing on it would be no line at all.
    const isLastAlone = value === '' && rowCells.length === 1 && cell.end === text.length
    const valStr = isLastAlone ? '""' : quoteIfNeeded(value, table.separator)
    return text.slice(0, cell.start) + valStr + text.slice(cell.end)
  })()
