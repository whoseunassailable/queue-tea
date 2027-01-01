import { holdsSecrets } from '../../files/domain/secret_files'
import type { Part } from './search_index'

// What a realm holds, cut into the parts it is found by.

// About a screen of a file, cut at an empty line where there is one near.
export const FILE_PART = { lines: 26, most: 46, chars: 4_000, each: 400 } as const
const READ_BYTES = 400_000
const NO_TEXT = /\.(?:png|jpe?g|gif|webp|ico|icns|bmp|avif|svg|pdf|zip|gz|tgz|7z|rar|exe|dll|so|dylib|node|wasm|bin|dat|db|sqlite3?|woff2?|ttf|otf|eot|mp[34]|wav|ogg|mov|webm|blend\d?|glb|psd|pyc|class|jar|map|lock)$/i
const MADE = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|npm-shrinkwrap\.json)$|\.min\.(?:js|css)$|\.snap$|(?:^|\/)node_modules\//i

export const isWorthReading = (path: string, bytes: number): boolean => bytes <= READ_BYTES && !NO_TEXT.test(path) && !MADE.test(path) && !holdsSecrets(path)

// Rows of data, where one part says as much as the next.
export const isData = (path: string): boolean => /\.(?:json[l5]?|log|csv|tsv|xml|txt|ya?ml|html?|geojson|sql)$/i.test(path)

export const weightOf = (path: string): number => {
  if (/(?:^|\/)(?:changelog|history|task[-_ ]?log)[^/]*$/i.test(path) || /\.(?:json|log|csv|html?|txt|ya?ml|toml)$/i.test(path)) return 0.5
  if (/(?:^|\/)(?:tests?|e2e|__tests__|fixtures?)\/|[._](?:spec|test|e2e)\.[^/]+$|(?:^|\/)test_[^/]+$/i.test(path)) return 0.65

  return /\.(?:md|mdx|rst)$/i.test(path) ? 0.85 : 1
}

// The lines in groups, each with the line it begins at. isEnd says where a
// group may end once it has enough.
const grouped = (text: string, isEnd: (next: string, group: readonly string[]) => boolean): { line: number; text: string }[] => {
  const groups: { line: number; lines: string[] }[] = []
  text.split('\n').forEach((line, i) => {
    const last = groups.at(-1)
    if (last === undefined || isEnd(line, last.lines)) groups.push({ line: i + 1, lines: [line] })
    else last.lines.push(line)
  })

  return groups.map(({ line, lines }) => ({ line, text: lines.join('\n').slice(0, FILE_PART.chars) }))
}

// hint: what its commits said about it, so it is found by what it was for.
export const fileParts = (path: string, text: string, hint: string): Part[] => {
  const weight = weightOf(path)

  return grouped(text, (_, group) => group.length >= FILE_PART.most || (group.length >= FILE_PART.lines && group.at(-1)?.trim() === '') || group.length * 40 > FILE_PART.chars * 4)
    .slice(0, FILE_PART.each)
    .map(({ line, text: part }) => ({ kind: 'file', ref: path, title: path, text: part, line, weight, ...(hint === '' ? {} : { hint }) }))
}

export const notePartsOf = ({ id, title, body, tags, folder }: { id: string; title: string; body: string; tags: string[]; folder: string }): Part[] =>
  grouped(body, (next, group) => (/^#{1,6} /.test(next) && group.join('').trim() !== '') || (group.length >= FILE_PART.lines && next.trim() === ''))
    .map(({ line, text }) => ({ kind: 'note', ref: id, title, text: text.trimEnd(), line, hint: [folder, ...tags].join(' '), weight: 1.25 }))

type QuestWords = { id: string; title: string; description: string | null; criteria: readonly string[]; tags?: readonly string[]; blockedReason: string | null }
export const questPart = ({ id, title, description, criteria, tags = [], blockedReason }: QuestWords): Part => ({
  kind: 'quest', ref: id, title, line: 1, weight: 1.25, hint: [...tags, blockedReason ?? ''].join(' '),
  text: [description ?? '', ...criteria.map(one => `- ${one}`)].filter(line => line !== '').join('\n'),
})

export const commitPart = ({ hash, day, subject, files }: { hash: string; day: string; subject: string; files: readonly string[] }): Part => ({ kind: 'commit', ref: hash, title: subject, text: day, line: 1, hint: files.slice(0, 40).join(' '), weight: 0.7 })

export const eventPart = ({ id, title, day, place, notes }: { id: string; title: string; day: string; place: string | null; notes: string | null }): Part => ({ kind: 'event', ref: id, title, text: [day, place ?? '', notes ?? ''].filter(line => line !== '').join('\n'), line: 1, weight: 1.2 })

export const talkPart = ({ id, who, day, text }: { id: string; who: string; day: string; text: string }): Part => ({ kind: 'talk', ref: id, title: '', text, line: 1, hint: `${who} ${day}`, weight: 0.8 })
