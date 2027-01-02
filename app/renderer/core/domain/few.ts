// The first few of a long list, and whether there is anything to fold.
export type Few<T> = { shown: T[]; total: number; canFold: boolean }

// The first few items, or all of them once the list is open. The kept one
// always shows, after the first few if it isn't among them.
export const fewOf = <T extends { id: string }>(items: readonly T[], first: number, isOpen: boolean, kept: string | null): Few<T> => {
  const limit = Math.max(0, first)
  const canFold = items.length > limit
  if (isOpen || !canFold) return { shown: [...items], total: items.length, canFold }
  const at = items.findIndex(item => item.id === kept)

  return { shown: [...items.slice(0, limit), ...(at < limit ? [] : items.slice(at, at + 1))], total: items.length, canFold }
}

// The neediest first, keeping the order of those that need as much.
export const needFirst = <T>(items: readonly T[], needOf: (item: T) => number): T[] =>
  items
    .map(item => ({ item, need: needOf(item) }))
    .sort((a, b) => b.need - a.need)
    .map(({ item }) => item)
