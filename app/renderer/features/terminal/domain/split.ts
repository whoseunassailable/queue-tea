export type Side = 'left' | 'right'

export type Split = { left: string | null; right: string | null; focus: Side }

export const ONE: Split = { left: null, right: null, focus: 'left' }

export const shownIn = (
  split: Split,
  ids: readonly string[]
): Split => {
  let left = split.left
  let right = split.right

  const isIn = (id: string | null) =>
    id !== null && ids.includes(id)

  if (!isIn(left)) left = null
  if (!isIn(right)) right = null

  if (left === null && right !== null) {
    left = right
    right = null
  } else if (left === right && left !== null) {
    right = null
  } else if (left === null && right === null) {
    const last = ids.at(-1)
    left = last !== undefined ? last : null
  }

  const focus = right === null ? 'left' : split.focus

  return { left, right, focus }
}

export const pickedIn = (
  split: Split,
  ids: readonly string[],
  id: string
): Split => {
  const shown = shownIn(split, ids)

  if (!ids.includes(id)) return shown

  if (shown.left === id) {
    return { left: id, right: shown.right, focus: 'left' }
  }

  if (shown.right === id) {
    return { left: shown.left, right: id, focus: 'right' }
  }

  if (shown.focus === 'left') {
    return { left: id, right: shown.right, focus: 'left' }
  } else {
    return { left: shown.left, right: id, focus: 'right' }
  }
}

export const splitWith = (
  split: Split,
  ids: readonly string[],
  id: string
): Split => {
  const shown = shownIn(split, ids)

  if (!ids.includes(id)) return shown

  if (shown.left === id) {
    return { left: shown.left, right: shown.right, focus: 'left' }
  }

  return { left: shown.left, right: id, focus: 'right' }
}

export const joined = (
  split: Split,
  ids: readonly string[]
): Split => {
  const shown = shownIn(split, ids)
  const left = shown.focus === 'left' ? shown.left : shown.right

  return { left, right: null, focus: 'left' }
}
