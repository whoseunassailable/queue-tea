export type ByteRow = { offset: string; hex: string[]; text: string }

export const BYTES_PER_ROW = 16

export const byteRowsOf = (bytes: Uint8Array, from = 0, rows = 256): ByteRow[] => {
  const first = Math.max(0, from)
  const last = Math.min(first + rows, Math.ceil(bytes.length / BYTES_PER_ROW))

  return Array.from({ length: Math.max(0, last - first) }, (_, i) => {
    const start = (first + i) * BYTES_PER_ROW
    const row = [...bytes.subarray(start, start + BYTES_PER_ROW)]

    return {
      offset: start.toString(16).padStart(8, '0'),
      hex: row.map(byte => byte.toString(16).padStart(2, '0')),
      text: row.map(byte => (byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : '.')).join(''),
    }
  })
}

const UNITS = ['KB', 'MB', 'GB'] as const

export const sizeText = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 bytes'
  if (bytes < 1024) return bytes === 1 ? '1 byte' : `${bytes} bytes`
  const sizes = UNITS.map((unit, i) => {
    const value = bytes / 1024 ** (i + 1)

    return { unit, value: value < 10 ? Math.round(value * 10) / 10 : Math.round(value) }
  })
  // What rounds to 1024 is 1 of the next unit; past the last there is none.
  const { unit, value } = sizes.find(size => size.value < 1024) ?? sizes[2]!

  return `${value} ${unit}`
}
