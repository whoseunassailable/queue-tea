export type SearchHit = {
  path: string,
  line: number,
  column: number,
  text: string
}
export type SearchAsk = {
  text: string,
  isRegex: boolean,
  isCaseSensitive: boolean,
  isWholeWord: boolean
}
export const HIT_TEXT = 240
export const SEARCH_LIMIT = 500

export const grepArgs = (ask: SearchAsk) =>
  [
    'grep',
    '-z',
    '-n',
    '--column',
    '-I',
    '--untracked',
    '--no-color',
    ...(!ask.isCaseSensitive ? ['-i'] : []),
    ...(ask.isWholeWord ? ['-w'] : []),
    ...(ask.isRegex ? ['-E'] : ['-F']),
    '-e',
    ask.text
  ]

const prepareText = (raw: string, column: number) => {
  const trimmed = raw.endsWith('\r') ? raw.slice(0, -1) : raw
  const needsPre = column > HIT_TEXT - 40

  if (!needsPre) {
    if (trimmed.length <= HIT_TEXT) return trimmed
    return trimmed.slice(0, HIT_TEXT - 1) + '…'
  }

  const startIndex = column - 1 - 40
  const seg = trimmed.slice(startIndex + 1)
  if (seg.length <= HIT_TEXT - 1) return '…' + seg
  const cut = seg.slice(0, HIT_TEXT - 2)
  return '…' + cut + '…'
}

export const hitsOf = (output: string, limit = SEARCH_LIMIT) => {
  const hits: SearchHit[] = []
  let isCut = false
  const lines = output.split('\n')

  for (const line of lines) {
    if (!line) continue
    const c1 = line.indexOf('\0')
    const c2 = line.indexOf('\0', c1 + 1)
    const c3 = line.indexOf('\0', c2 + 1)
    if (c1 === -1 || c2 === -1 || c3 === -1) continue
    const path = line.slice(0, c1)
    const ln = line.slice(c1 + 1, c2)
    const col = line.slice(c2 + 1, c3)
    const rawText = line.slice(c3 + 1)
    const lineNum = Number(ln)
    const colNum = Number(col)
    if (Number.isNaN(lineNum) || Number.isNaN(colNum) || lineNum < 1 || colNum < 1 || !Number.isInteger(lineNum) || !Number.isInteger(colNum)) continue

    if (hits.length >= limit) {
      isCut = true
      continue
    }

    const text = prepareText(rawText, colNum)
    hits.push({ path, line: lineNum, column: colNum, text })
  }

  return { hits, isCut }
}
