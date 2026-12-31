// Which quest someone means, from the words they used for it.

export type Named = { id: string; title: string }
export type Match<T extends Named> = { kind: 'one'; quest: T } | { kind: 'many'; quests: T[] } | { kind: 'none' }

const plain = (text: string): string => text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim()

// The first of these that finds any: its id, its whole title, a title that
// starts with the words as a whole, one that holds them all.
export const questNamed = <T extends Named>(words: string, quests: readonly T[]): Match<T> => {
  const wanted = plain(words)
  if (wanted === '') return { kind: 'none' }
  const parts = wanted.split(' ')
  const tests: ((quest: T) => boolean)[] = [
    quest => quest.id.toLowerCase() === words.trim().toLowerCase(),
    quest => plain(quest.title) === wanted,
    quest => `${plain(quest.title)} `.startsWith(`${wanted} `),
    quest => {
      const title = plain(quest.title).split(' ')

      return parts.every(part => title.some(word => word.startsWith(part)))
    },
  ]
  for (const test of tests) {
    const found = quests.filter(test)
    if (found.length === 1 && found[0] !== undefined) return { kind: 'one', quest: found[0] }
    if (found.length > 1) return { kind: 'many', quests: found }
  }

  return { kind: 'none' }
}
