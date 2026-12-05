// Where a JSON text first goes wrong, found by reading it rather than from
// the parser's message: each engine words that message its own way, and some
// (Bun's) name no place at all. Plain code, so the mod and the app share it.

export type Place = { line: number; column: number }

const isSpace = (c: string): boolean => c === ' ' || c === '\t' || c === '\n' || c === '\r'
const isDigit = (c: string): boolean => c >= '0' && c <= '9'
const isHex = (c: string): boolean => isDigit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')

// Thrown at the first character that can't be there; the end of the text
// counts as a character when the value stops short.
class Fault {
  constructor(readonly at: number) {}
}

const scan = (text: string): void => {
  let i = 0
  const peek = (): string => text[i] ?? ''
  const fail = (): never => {
    throw new Fault(i)
  }
  const skip = () => {
    while (isSpace(peek())) i += 1
  }
  const expect = (c: string) => {
    if (peek() !== c) fail()
    i += 1
  }
  const digits = () => {
    if (!isDigit(peek())) fail()
    while (isDigit(peek())) i += 1
  }

  const string = () => {
    expect('"')
    for (;;) {
      const c = peek()
      if (c === '' || c < ' ') fail()
      i += 1
      if (c === '"') return
      if (c !== '\\') continue
      const e = peek()
      if (e === 'u') {
        i += 1
        for (let n = 0; n < 4; n += 1) {
          if (!isHex(peek())) fail()
          i += 1
        }
      } else if ('"\\/bfnrt'.includes(e) && e !== '') {
        i += 1
      } else {
        fail()
      }
    }
  }

  const number = () => {
    if (peek() === '-') i += 1
    if (peek() === '0') i += 1
    else digits()
    if (peek() === '.') {
      i += 1
      digits()
    }
    if (peek() === 'e' || peek() === 'E') {
      i += 1
      if (peek() === '+' || peek() === '-') i += 1
      digits()
    }
  }

  const word = (w: string) => {
    for (const c of w) expect(c)
  }

  // Each array or object nests one call deeper; a record is a few levels deep.
  const value = (): void => {
    skip()
    const c = peek()
    if (c === '{') {
      i += 1
      skip()
      if (peek() === '}') {
        i += 1

        return
      }
      for (;;) {
        skip()
        string()
        skip()
        expect(':')
        value()
        skip()
        if (peek() === '}') {
          i += 1

          return
        }
        expect(',')
      }
    }
    if (c === '[') {
      i += 1
      skip()
      if (peek() === ']') {
        i += 1

        return
      }
      for (;;) {
        value()
        skip()
        if (peek() === ']') {
          i += 1

          return
        }
        expect(',')
      }
    }
    if (c === '"') return string()
    if (c === '-' || isDigit(c)) return number()
    if (c === 't') return word('true')
    if (c === 'f') return word('false')
    if (c === 'n') return word('null')
    fail()
  }

  value()
  skip()
  if (i < text.length) fail()
}

// The line and column, counted from 1, of the first character that makes the
// text not JSON. Null when it is JSON, or too deeply nested to read this way.
export const jsonFaultPlace = (text: string): Place | null => {
  try {
    scan(text)

    return null
  } catch (err) {
    // Anything but a Fault is the stack running out on deep nesting: no place.
    if (!(err instanceof Fault)) return null
    const before = text.slice(0, err.at)

    return { line: before.split('\n').length, column: err.at - (before.lastIndexOf('\n') + 1) + 1 }
  }
}
