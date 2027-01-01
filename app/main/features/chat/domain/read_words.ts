export type HelperName = 'brewquest' | 'tea-ch' | 'tea-cide' | 'tea-dd' | 'tea-concile' | 'mocha-mockup' | 'chai-pter' | 'commit-chai-n'
export type Asked =
  | { kind: 'help' }
  | { kind: 'status' }
  | { kind: 'worked'; when: 'today' | 'yesterday' | 'week' }
  | { kind: 'ready' }
  | { kind: 'start'; what: 'all' | string }
  | { kind: 'putBack'; what: string }
  | { kind: 'putBackAll'; priority: 'urgent' | 'high' | 'mid' | 'okay' | 'low' | null }
  | { kind: 'why'; what: string }
  | { kind: 'priority'; what: string; to: 'urgent' | 'high' | 'mid' | 'okay' | 'low' }
  | { kind: 'open'; what: string }
  | { kind: 'add'; title: string }
  | { kind: 'remember'; what: string }
  | { kind: 'forget'; what: string }
  | { kind: 'memories' }
  | { kind: 'note'; text: string }
export type Read = { to: HelperName | null; asked: Asked | null; words: string }
type Priority = Extract<Asked, { kind: 'priority' }>['to']

const HELPERS: readonly HelperName[] = ['brewquest', 'tea-ch', 'tea-cide', 'tea-dd', 'tea-concile', 'mocha-mockup', 'chai-pter', 'commit-chai-n']
const MOST_CHARS = 300

const PRIORITIES: ReadonlyMap<string, Priority> = new Map([['urgent', 'urgent'], ['high', 'high'], ['mid', 'mid'], ['medium', 'mid'], ['okay', 'okay'], ['low', 'low']])
const P = `(${[...PRIORITIES.keys()].join('|')})`
const priorityOf = (word: string): Priority => PRIORITIES.get(word.toLowerCase()) ?? 'mid'

// Requests that are always the same words.
const SAME: ReadonlyMap<string, Asked> = new Map<string, Asked>([
  ...['help', 'what can you do'].map(words => [words, { kind: 'help' }] as const),
  ...['status', 'what is running', "what's running", 'what are you doing'].map(words => [words, { kind: 'status' }] as const),
  ...(['today', 'yesterday', 'this week'] as const).flatMap(when =>
    ['what did we do', 'what did we work on', 'what were we working on'].map(words => [`${words} ${when}`, { kind: 'worked', when: when === 'this week' ? 'week' : when }] as const)),
  ...['what can start', 'what can run in parallel', 'what tasks can run in parallel', 'what quests can run in parallel', "what's next", 'what is next'].map(words => [words, { kind: 'ready' }] as const),
  ...['start all', 'start all quests', 'start all eligible quests', 'start everything'].map(words => [words, { kind: 'start', what: 'all' }] as const),
  ...['pause all quests', 'pause all', 'put all back'].map(words => [words, { kind: 'putBackAll', priority: null }] as const),
  ...['what do you remember', 'what do you know'].map(words => [words, { kind: 'memories' }] as const),
])

// Requests about something, in the order they are tried. Each has the thing
// first and, for a priority, that second.
const ABOUT: readonly { shape: string; asked: (what: string, second: string) => Asked }[] = [
  { shape: 'start (.+)', asked: what => ({ kind: 'start', what }) },
  { shape: 'pause (.+)|put (.+) back|put back (.+)', asked: what => ({ kind: 'putBack', what }) },
  { shape: 'why is (.+) (?:waiting|failing|blocked|sealed)|explain (.+)', asked: what => ({ kind: 'why', what }) },
  { shape: `set (.+) to ${P}(?: priority)?`, asked: (what, to) => ({ kind: 'priority', what, to: priorityOf(to) }) },
  { shape: `make (.+) ${P}(?: priority)?`, asked: (what, to) => ({ kind: 'priority', what, to: priorityOf(to) }) },
  { shape: 'open (?:(?:the )?file )?(.+)', asked: what => ({ kind: 'open', what }) },
  { shape: '(?:add quest|add a quest|new quest):? (.+)', asked: title => ({ kind: 'add', title }) },
  { shape: 'remember (?:that )?(.+)', asked: what => ({ kind: 'remember', what }) },
  { shape: 'forget (.+)', asked: what => ({ kind: 'forget', what }) },
]
const SHAPES = ABOUT.map(({ shape, asked }) => ({ shape: new RegExp(`^(?:${shape})$`, 'is'), asked }))
const PAUSE_SOME = new RegExp(`^pause all ${P}(?:[- ]priority)? quests$`)

const oneLine = (text: string): string => text.trim().replace(/\s+/g, ' ')
const unquoted = (text: string): string => (/^".+"$/.test(text) ? text.slice(1, -1) : text)

// A note is kept as it was typed, line breaks and all.
const NOTE = /^(?:note|(?:make|take|write|add) (?:a|me a) note|(?:write|note|jot) (?:this|it) down)(?:: *| that )(.+)$/is
const askedOf = (typed: string): Asked | null => {
  const note = NOTE.exec(typed.trim())?.[1]?.trim()
  if (note !== undefined && !/^note that /i.test(typed.trim())) return { kind: 'note', text: note }
  const text = typed.trim().replaceAll('’', "'").replace(/[.!?]$/, '').trim().replace(/^please\s+/i, '')
  const plain = oneLine(text).toLowerCase()
  const same = SAME.get(plain)
  if (same !== undefined) return same
  const some = PAUSE_SOME.exec(plain)?.[1]
  if (some !== undefined) return { kind: 'putBackAll', priority: priorityOf(some) }
  // Line breaks stay here: a thing that holds one is no plain request.
  const spaced = text.replace(/ +/g, ' ')
  for (const { shape, asked } of SHAPES) {
    const [what, second] = shape.exec(spaced)?.slice(1).filter(part => part !== undefined) ?? []
    if (what !== undefined) return /[\r\n]/.test(what.trim()) || what.length > MOST_CHARS ? null : asked(unquoted(what), second ?? '')
  }

  return null
}

const calledIn = (text: string, name: HelperName) => new RegExp(`^@${name.replaceAll('-', '[- ]?')}(?![\\p{L}\\p{N}_-])[\\s,:]*`, 'iu').exec(text)
// The words as typed, without the name of the helper they begin with.
export const withoutName = (typed: string): string => {
  const text = typed.trimStart()

  return text.slice(HELPERS.map(name => calledIn(text, name)?.[0].length ?? 0).find(length => length > 0) ?? 0).trim()
}

export const readWords = (typed: string): Read => {
  const text = typed.trimStart()
  for (const name of HELPERS) {
    const called = calledIn(text, name)
    if (called === null) continue
    const rest = text.slice(called[0].length)

    return { to: name, asked: askedOf(rest), words: oneLine(rest) }
  }

  return { to: null, asked: askedOf(typed), words: oneLine(typed) }
}
