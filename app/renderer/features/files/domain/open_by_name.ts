export type Found = { path: string; score: number; at: number[] }
export const FOUND_SHOWN = 50
export const foundFor =
  (
    typed: string,
    paths: readonly string[],
    recent: readonly string[]
  ): Found[] => {
    const normTyped = typed.trim()
      .replace(/ /g, '')
      .replace(/\\/g, '/')
      .toLowerCase()

    const recentSet = new Set(recent)

    if (normTyped === '') {
      const results: Found[] = []

      for (const r of recent) if (paths.includes(r)) results.push({ path: r, score: 0, at: [] })

      return results
    }

    const matches: Found[] = []

    for (const p of paths) {
      const lowerPath = p.toLowerCase()
      const slashIdx = p.lastIndexOf('/')
      const nameStart = slashIdx + 1
      const fileName = p.slice(nameStart)
      const lowerName = fileName.toLowerCase()
      const extIdx = fileName.lastIndexOf('.')
      const baseName = extIdx > -1 ? fileName.slice(0, extIdx) : fileName
      const lowerBase = baseName.toLowerCase()
      const lowerFull = fileName.toLowerCase()

      let indices: number[] | null = null
      let baseScore = 0

      /** Way 1: typed as one piece inside file name, first place */
      const iStart = lowerName.indexOf(normTyped)
      if (iStart >= 0) {
        indices = []
        for (let i = 0; i < normTyped.length; i++) {
          indices.push(nameStart + iStart + i)
        }
        baseScore = 400
      }

      /** Way 2: typed as one piece anywhere in path, last place */
      if (indices === null) {
        const ip = lowerPath.lastIndexOf(normTyped)
        if (ip >= 0) {
          indices = []
          for (let i = 0; i < normTyped.length; i++) {
            indices.push(ip + i)
          }
          baseScore = 300
        }
      }

      /** Way 3: characters in order inside file name, earliest possible */
      if (indices === null) {
        let curr = nameStart
        indices = []
        let ok = true
        for (const ch of normTyped) {
          const idx = lowerName.indexOf(ch, curr - nameStart)
          if (idx === -1) {
            ok = false; break
          }
          indices.push(nameStart + idx)
          curr = nameStart + idx + 1
        }
        if (ok) baseScore = 200
        else indices = null
      }

      /** Way 4: characters in order in whole path, earliest possible */
      if (indices === null) {
        let curr = 0
        indices = []
        let ok = true
        for (const ch of normTyped) {
          const idx = lowerPath.indexOf(ch, curr)
          if (idx === -1) {
            ok = false; break
          }
          indices.push(idx)
          curr = idx + 1
        }
        if (ok) baseScore = 100
        else indices = null
      }

      if (indices === null) continue

      let score = baseScore

      if (indices[0] === nameStart) score += 50

      if (normTyped === lowerBase || normTyped === lowerFull) score += 100

      if (recentSet.has(p)) score += 20

      score -= p.length / 100

      matches.push({ path: p, score, at: indices })
    }

    matches.sort(
      (a, b) => {
        if (a.score !== b.score) return b.score - a.score
        return a.path < b.path ? -1 : a.path > b.path ? 1 : 0
      }
    )

    if (matches.length > FOUND_SHOWN) return matches.slice(0, FOUND_SHOWN)
    return matches
  }
