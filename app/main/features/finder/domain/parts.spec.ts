import { describe, expect, it } from 'vitest'

import { makeTask } from '../../tasks/api/fixtures'
import { FILE_PART, commitPart, eventPart, fileParts, isWorthReading, notePartsOf, questPart, talkPart } from './parts'

const lines = (n: number, of = (i: number) => `line ${i}`) => Array.from({ length: n }, (_, i) => of(i + 1)).join('\n')

describe('a file', () => {
  it('comes in parts that each know where they begin', () => {
    const parts = fileParts('src/gate.ts', lines(100), '')

    expect(parts.length).toBeGreaterThan(1)
    expect(parts[0]).toMatchObject({ kind: 'file', ref: 'src/gate.ts', title: 'src/gate.ts', line: 1 })
    expect(parts.map(part => part.text).join('\n')).toBe(lines(100))
    for (const part of parts) expect(part.text.split('\n')[0]).toBe(`line ${part.line}`)
  })

  it('is split at an empty line where there is one, so a function stays whole', () => {
    const text = lines(60, i => (i === 31 ? '' : `line ${i}`))

    expect(fileParts('a.ts', text, '')[1]!.line).toBe(32)
  })

  it('without any text is still found by its name', () => {
    expect(fileParts('src/gate.ts', '', '')).toHaveLength(1)
  })

  it('counts for less when it is a test, a log or a list of changes', () => {
    const weight = (path: string) => fileParts(path, 'x', '')[0]!.weight!

    expect(weight('src/gate.ts')).toBeGreaterThan(weight('src/gate.spec.ts'))
    expect(weight('docs/gate.md')).toBeGreaterThan(weight('CHANGELOG.md'))
  })

  it('has no part longer than a model can take', () => {
    for (const part of fileParts('a.txt', 'x'.repeat(50_000), '')) expect(part.text.length).toBeLessThanOrEqual(FILE_PART.chars)
  })

  it.each([['app/package-lock.json', 90_000], ['dist/app.min.js', 2_000], ['logo.png', 2_000], ['data.csv', 2_000_000], ['.env', 20], ['keys/id_rsa', 20]])('%s isn’t read', (path, bytes) => {
    expect(isWorthReading(path, bytes)).toBe(false)
  })

  it.each([['src/gate.ts', 9_000], ['README', 300], ['Makefile', 300], ['docs/a.md', 90_000]])('%s is read', (path, bytes) => {
    expect(isWorthReading(path, bytes)).toBe(true)
  })
})

describe('the rest of a realm', () => {
  it('a note comes by its headings, each part named after the note', () => {
    const parts = notePartsOf({ id: 'n-1', title: 'Signing', body: 'What we need.\n\n## Where it stands\n\nOrdered.', tags: ['release'], folder: 'Release' })

    expect(parts).toMatchObject([{ kind: 'note', ref: 'n-1', title: 'Signing', line: 1 }, { ref: 'n-1', line: 3, text: '## Where it stands\n\nOrdered.' }])
    expect(parts[0]!.hint).toContain('release')
  })

  it('a quest brings what it is for and what shows it is done', () => {
    expect(questPart(makeTask({ id: 'a', title: 'Mend the gate', description: 'Twice.', criteria: ['Once only'] }))).toMatchObject({ kind: 'quest', ref: 'a', title: 'Mend the gate', text: 'Twice.\n- Once only' })
  })

  it('a commit brings the files it changed as words to find it by', () => {
    expect(commitPart({ hash: 'abc', day: '2026-12-30', subject: 'fixed the gate', files: ['src/gate.ts'] })).toMatchObject({ kind: 'commit', ref: 'abc', title: 'fixed the gate', text: '2026-12-30', hint: 'src/gate.ts' })
  })

  it('an event and a line of the talk', () => {
    expect(eventPart({ id: 'e', title: 'Call Ana', day: '2027-01-04 15:00', place: 'Zoom', notes: null })).toMatchObject({ kind: 'event', title: 'Call Ana', text: '2027-01-04 15:00\nZoom' })
    expect(talkPart({ id: 'c', who: 'The person', day: '2026-12-30', text: 'html it is' })).toMatchObject({ kind: 'talk', ref: 'c', title: '', text: 'html it is' })
  })
})
