// Which files someone means when they say "open …": the exact path first, then
// the exact name, then a name or path that holds the words.
export const filesNamed = (words: string, paths: readonly string[]): string[] => {
  const wanted = words.trim().replaceAll('\\', '/').replace(/^\.?\//, '').toLowerCase()
  if (wanted === '') return []
  const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)
  const tests: ((path: string) => boolean)[] = [
    path => path === wanted,
    path => path.endsWith(`/${wanted}`) || nameOf(path) === wanted,
    path => nameOf(path).replace(/\.[^.]*$/, '') === wanted,
    path => path.includes(wanted),
  ]
  for (const test of tests) {
    const found = paths.filter(path => test(path.toLowerCase()))
    if (found.length > 0) return found
  }

  return []
}
