// The files a TypeScript or JavaScript file brings in by a relative path, for
// go to definition. Packages and path aliases are left out: the editor doesn't
// know the project's packages or its settings.
const FROM = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])(\.{1,2}(?:\/[^'"\n]*)?)\1/g
const PASSED_ON = /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*(['"])(\.{1,2}(?:\/[^'"\n]*)?)\1/g
const ENDINGS = ['.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mts', '.mjs', '.cts', '.cjs'] as const
const WRITTEN_AS: Record<string, readonly string[]> = { '.js': ['.ts', '.tsx', '.d.ts'], '.jsx': ['.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'] }

const namesIn = (text: string, pattern: RegExp): string[] => [...new Set([...text.matchAll(pattern)].map(found => found[2] ?? ''))]
export const importsOf = (text: string): string[] => namesIn(text, FROM)
// What a file only hands on from another: the definition is a file further.
export const passedOn = (text: string): string[] => namesIn(text, PASSED_ON)

// Where an import may lead, best first; none when it leads out of the folder.
export const placesOf = (from: string, name: string): string[] => {
  const parts = from.split('/').slice(0, -1)
  for (const part of name.split('/')) {
    if (part === '..' && parts.pop() === undefined) return []
    if (part !== '..' && part !== '.' && part !== '') parts.push(part)
  }
  const path = parts.join('/')
  const inFolder = ENDINGS.map(ending => (path === '' ? `index${ending}` : `${path}/index${ending}`))
  if (path === '' || /(^|\/)\.{0,2}$/.test(name)) return inFolder
  const ending = /\.[cm]?[jt]sx?$/.exec(path)?.[0]
  // './a.js' is how TypeScript writes an import of a.ts.
  const own = ending === undefined ? [] : [...(WRITTEN_AS[ending] ?? []).map(other => path.slice(0, -ending.length) + other), path]

  return [...new Set([...own, ...ENDINGS.map(one => path + one), ...inFolder])]
}
