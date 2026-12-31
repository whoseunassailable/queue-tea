// Links, then what moves, clears, hides or colours, then the short ones such as a character set.
const TERMINAL_CODES = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-?]*[ -/]*[@-~]|\x1b[ -/]*[0-~]/g

// What a terminal would leave standing: no codes, and a line that was written over as it ended.
export const shownText = (text: string): string =>
  text.replace(TERMINAL_CODES, '').replace(/\r+/g, '\r').split('\n').map(line => {
    const said = line.endsWith('\r') ? line.slice(0, -1) : line

    return said.slice(said.lastIndexOf('\r') + 1)
  }).join('\n')
