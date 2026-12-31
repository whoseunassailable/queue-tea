export type Mentionable = { id: string; name: string }
export type Mention = { from: number; to: number; typed: string }

export const mentionAt = (
  text: string,
  caret: number
): Mention | null => {
  if (caret < 0 || caret > text.length) {
    return null
  }

  const isSpace = (ch: string): boolean => /\s/.test(ch)

  let start = -1

  for (let i = caret - 1; i >= 0; i--) {
    const ch = text[i]
    if (ch === '@') {
      if (i > 0) {
        const prev = text[i - 1]
        if (prev === undefined || !isSpace(prev)) {
          continue
        }
      }

      let valid = true
      for (let j = i + 1; j < caret; j++) {
        const mid = text[j]
        if (
          mid === undefined ||
          !/[a-zA-Z0-9-]/.test(mid)
        ) {
          valid = false
          break
        }
      }

      if (valid) {
        start = i
        break
      }
    }
  }

  if (start === -1) {
    return null
  }

  const typed = text.slice(start + 1, caret)

  let to = caret
  while (to < text.length) {
    const t = text[to]
    if (t === undefined || !/[a-zA-Z0-9-]/.test(t)) {
      break
    }
    to++
  }

  return {
    from: start,
    to,
    typed
  }
}

export const mentionsFor = (
  typed: string,
  all: readonly Mentionable[]
): Mentionable[] => {
  const normalize = (s: string): string =>
    s.replace(/[-\s]/g, '').toLowerCase()

  const clean = normalize(typed)
  if (clean.length === 0) {
    return all.slice()
  }

  const prefix: Mentionable[] = []
  const others: Mentionable[] = []

  for (const m of all) {
    const nName = normalize(m.name)
    const nId = normalize(m.id)
    if (nName.startsWith(clean) || nId.startsWith(clean)) {
      prefix.push(m)
    } else if (nName.includes(clean) || nId.includes(clean)) {
      others.push(m)
    }
  }

  return prefix.concat(others)
}

export const withMention = (
  text: string,
  mention: Mention,
  name: string
): { text: string; caret: number } => {
  const before = text.slice(0, mention.from)
  const suffix = text.slice(mention.to)
  const prefix = before + '@' + name

  if (suffix.startsWith(' ')) {
    const newText = prefix + suffix
    const caretPos = prefix.length + 1
    return {
      text: newText,
      caret: caretPos
    }
  } else {
    const newText = prefix + ' ' + suffix
    const caretPos = prefix.length + 1
    return {
      text: newText,
      caret: caretPos
    }
  }
}
