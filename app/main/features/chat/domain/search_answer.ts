// What a search gives a model to read. A common word is in hundreds of files,
// so the ones most likely meant come first, each with only a few of its lines.

// A name as code writes it, with a _ or a capital inside. Looked for by such a
// name, where it is defined says more than where it is used.
export const codeNames = (text: string): string[] => [...new Set(text.match(/\b[A-Za-z$][\w$]*(?:_|[a-z][A-Z])[\w$]*\b/g) ?? [])].slice(0, 2)
export const definitionOf = (name: string): string => `(const|let|var|val|function|class|type|interface|enum|def|struct|trait|fn|func|static|final) +${name.replaceAll('$', '[$]')}([^A-Za-z0-9_$]|$)`

type Hit = { path: string; line: number; text: string }

export const SEARCH_SHOWN = { files: 24, lines: 4, names: 12, chars: 180 } as const

const isTest = (path: string): boolean => /(^|\/)(tests?|e2e|__tests__)\/|\.(spec|test|e2e)\.[^/]+$/i.test(path)
const isText = (path: string): boolean => /\.(md|mdx|txt|log|json|lock|csv|svg|html)$/i.test(path)
const plain = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, '')
const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

// words: what was looked for. named: the files whose name holds all of them.
export const searchAnswer = (words: readonly string[], hits: readonly Hit[], named: readonly string[]): string | null => {
  const files = new Map<string, Hit[]>()
  for (const hit of hits) files.set(hit.path, [...(files.get(hit.path) ?? []), hit])
  if (files.size === 0 && named.length === 0) return null
  const score = (path: string): number => {
    const lines = (files.get(path) ?? []).map(hit => hit.text.toLowerCase())
    const held = words.filter(word => lines.some(line => line.includes(word.toLowerCase()))).length

    return held * 10 + (words.every(word => plain(baseOf(path)).includes(plain(word))) ? 5 : 0) + (isText(path) ? 0 : isTest(path) ? 2 : 3)
  }
  const ranked = [...files.keys()].map((path, i) => ({ path, i, score: score(path) })).sort((a, b) => b.score - a.score || a.i - b.i)
  const shown = ranked.slice(0, SEARCH_SHOWN.files).map(({ path }) => {
    const lines = files.get(path) ?? []
    const more = lines.length - SEARCH_SHOWN.lines

    return [path, ...lines.slice(0, SEARCH_SHOWN.lines).map(hit => `  ${hit.line}: ${hit.text.trim().slice(0, SEARCH_SHOWN.chars)}`), ...(more > 0 ? [`  (and ${more} more lines here)`] : [])].join('\n')
  })
  const only = named.filter(path => !files.has(path))

  return [
    ...shown,
    ...(ranked.length > SEARCH_SHOWN.files ? [`(and ${ranked.length - SEARCH_SHOWN.files} more files: look for something more exact)`] : []),
    ...(only.length > 0 ? [`Files whose name holds it: ${only.slice(0, SEARCH_SHOWN.names).join(', ')}`] : []),
  ].join('\n')
}

// A sentence of a few words is rarely in a file as it stands.
export const wordsOf = (text: string): string[] => [...new Set(text.split(/[^\p{L}\p{N}_.$-]+/u).filter(word => word.length > 2))].slice(0, 5)
export const isNamed = (path: string, words: readonly string[]): boolean => words.length > 0 && words.every(word => plain(baseOf(path)).includes(plain(word)))
