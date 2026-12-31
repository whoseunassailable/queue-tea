import type { EngineApi } from '../../../../../shared/engine_api'
import type { Place } from '../../../../../shared/files'
import { ask } from '../../../../core/api/engine_client'
import { typeOf } from '../../domain/file_kind'
import { importsOf, passedOn, placesOf } from '../../domain/imports'

export type Neighbour = { path: string; text: string }
// isAll is false when there were more than could be read.
export type Uses = { files: Neighbour[]; isAll: boolean }
// Enough for any file a person writes; one that brings in more is a machine's.
const MOST = 60
// How far a definition is followed through files that only hand it on.
const DEEP = 3
// A name that more files than this hold is found by words, in Search.
export const MOST_USES = 200
const LINKED = ['typescript', 'javascript']

// Reads files once each, up to a number of them. One that can't be read is
// left out: the editor then just doesn't lead there.
const reader = (engine: EngineApi, place: Place, path: string, most: number) => {
  const seen = new Set([path])
  const found: Neighbour[] = []
  const take = async (paths: readonly string[]): Promise<Neighbour[]> => {
    const fresh = [...new Set(paths)].filter(one => !seen.has(one)).slice(0, Math.max(0, most - seen.size + 1))
    fresh.forEach(one => seen.add(one))
    const read = await Promise.all(fresh.map(async (one): Promise<Neighbour[]> => {
      const answer = await ask(engine, () => engine.readFile(place, one))

      return answer.ok && answer.data.kind === 'text' ? [{ path: one, text: answer.data.text }] : []
    }))
    found.push(...read.flat())

    return read.flat()
  }
  const follow = async (from: string, names: readonly string[], left: number): Promise<void> => {
    const wanted = names.map(name => placesOf(from, name)).filter(places => places.length > 0).slice(0, MOST)
    if (wanted.length === 0) return
    const there = await ask(engine, () => engine.firstThere(place, wanted))
    if (!there.ok) return
    const read = await take(there.data.filter(one => one !== null))
    if (left > 1) await Promise.all(read.map(one => follow(one.path, passedOn(one.text), left - 1)))
  }

  return { found, take, follow }
}

// The files the open one refers to, read so that go to definition finds them.
export const neighboursOf = async (engine: EngineApi, place: Place, path: string, text: string): Promise<Neighbour[]> => {
  const { found, follow } = reader(engine, place, path, MOST)
  await follow(path, importsOf(text), DEEP)

  return found
}

// The files that say a name, and the ones between them and the open one, read
// so that the editor can tell which of them mean this very name.
export const usesOf = async (engine: EngineApi, place: Place, path: string, name: string): Promise<Uses> => {
  const answer = await ask(engine, () => engine.searchFiles(place, { text: name, isRegex: false, isCaseSensitive: true, isWholeWord: true }))
  if (!answer.ok) return { files: [], isAll: false }
  const { found, take, follow } = reader(engine, place, path, MOST_USES)
  const paths = [...new Set(answer.data.hits.map(hit => hit.path))].filter(one => one !== path && LINKED.includes(typeOf(one).language))
  const users = await take(paths)
  await Promise.all(users.map(user => follow(user.path, importsOf(user.text), DEEP)))

  return { files: found, isAll: !answer.data.isCut && users.length === paths.length }
}
