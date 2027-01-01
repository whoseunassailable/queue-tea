// A flowchart with the slips models make: a label with brackets in it and no
// quotes round it, or a box with a name in quotes and no id. Only used when the
// text can't be drawn as it is.

const quoted = (label: string): string => `"${label.trim().replaceAll('"', '#quot;')}"`
// What follows a box: the end of the line, an arrow, a class or another box.
const AFTER = String.raw`(?=\s*(?:$|[-=~&;<]|:::|\.-))`
const SQUARE = new RegExp(String.raw`([\w-]+)\[(?!["[(/\\])([^\n]*?)\]${AFTER}`, 'gm')
const CURLY = new RegExp(String.raw`([\w-]+)\{(?!["{])([^\n]*?)\}${AFTER}`, 'gm')
const ROUND = new RegExp(String.raw`([\w-]+)\((?!["([])([^\n]*?)\)${AFTER}`, 'gm')

// Only the parts that aren't in quotes already.
const outside = (text: string, work: (part: string) => string): string => text.split(/("[^"\n]*")/).map((part, i) => (i % 2 === 1 ? part : work(part))).join('')

export const mendDiagram = (text: string): string => {
  if (!/^\s*(?:graph|flowchart)\b/.test(text)) return text
  const boxes = new Map<string, string>()
  const named = text.replace(/(^|[\s&])"([^"\n]+)"(?=\s*(?:$|[-=~&;<]))/gm, (_, before: string, name: string) => {
    if (!boxes.has(name)) boxes.set(name, `box${boxes.size + 1}`)

    return `${before}${boxes.get(name)}["${name}"]`
  })
  const square = named.replace(SQUARE, (_, id: string, label: string) => `${id}[${quoted(label)}]`)
  const curly = square.replace(CURLY, (_, id: string, label: string) => `${id}{${quoted(label)}}`)

  return outside(curly, part => part.replace(ROUND, (_, id: string, label: string) => `${id}(${quoted(label)})`))
}
