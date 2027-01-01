import { titlesText } from '../../../../../hooks/shared/backlog/domain/services/families'
import type { BoardEntry, QuestRow } from '../../../../shared/engine_api'
import { formatAge, formatSpan } from '../../../core/domain/format'
import { t } from '../../../l10n/en'
import type { ReadableView } from '../../workspace/state_management/workspace_store'

export type Row = {
  quest: QuestRow
  isChapter: boolean
  sagaOf: Extract<BoardEntry, { kind: 'saga' }> | null
  isFolded: boolean
  // The ★ hidden inside a folded saga.
  foldedStar: QuestRow | null
}

const plain = (quest: QuestRow, isChapter: boolean): Row => ({ quest, isChapter, sagaOf: null, isFolded: false, foldedStar: null })

// The board as one list: a saga, then its chapters directly under it unless
// it is folded.
export const rowsOf = (entries: BoardEntry[], folded: readonly string[] = []): Row[] =>
  entries.flatMap(entry => {
    if (entry.kind === 'quest') return [plain(entry.quest, false)]
    const isFolded = folded.includes(entry.quest.id)
    const saga: Row = { quest: entry.quest, isChapter: false, sagaOf: entry, isFolded, foldedStar: isFolded ? (entry.chapters.find(c => c.isStar) ?? null) : null }

    return isFolded ? [saga] : [saga, ...entry.chapters.map(chapter => plain(chapter, true))]
  })

// A narrowed board keeps a saga with only the chapters that matched. What's said
// about the saga itself still has to be about all of it.
export const withWholeSagas = (rows: Row[], view: ReadableView): Row[] => {
  const whole = [...view.ready, ...view.sealed]

  return rows.map(row => {
    const saga = row.sagaOf === null ? undefined : whole.find(entry => entry.quest.id === row.quest.id)

    return saga?.kind === 'saga' ? { ...row, sagaOf: saga } : row
  })
}

export const metaOf = (entry: Pick<Row, 'quest' | 'sagaOf'>): string => {
  const { quest, sagaOf } = entry
  const difficulty = t.difficulty[quest.difficulty]
  const estimate = formatSpan(quest.estimateMinutes)
  const waited = formatAge(quest.waitedMs)
  if (sagaOf !== null) return t.quest.sagaMeta(sagaOf.progress.done, sagaOf.progress.total, difficulty, estimate, waited)

  const meta = quest.sealedBecause === null ? t.quest.meta(difficulty, estimate, waited) : `⊘ ${quest.sealedBecause}`
  // The row stands under its first saga; the others are named.
  const others = quest.parents.slice(1).map(parent => parent.title)

  return others.length === 0 ? meta : `${meta} · ${t.quest.alsoPartOf(titlesText(others))}`
}

// The saga a folded board hides this quest under, or null when none does.
export const sagaHiding = (view: ReadableView, id: string, folded: readonly string[]): string | null =>
  [...view.ready, ...view.sealed].find(entry => entry.kind === 'saga' && folded.includes(entry.quest.id) && entry.chapters.some(chapter => chapter.id === id))?.quest.id ?? null

// The quest filed under this title; of two with it, the one filed last.
export const questTitled = (view: ReadableView, title: string): QuestRow | null =>
  rowsOf([...view.ready, ...view.sealed])
    .map(row => row.quest)
    .filter(quest => quest.title === title.trim())
    .sort((a, b) => b.created.localeCompare(a.created))[0] ?? null

// The quest the detail pane opens on: the one picked, else the ★, else the first.
export const openRow = (rows: Row[], picked: string | undefined): Row | null =>
  rows.find(r => r.quest.id === picked) ?? rows.find(r => r.quest.isStar) ?? rows[0] ?? null

// The row after or before the open one, staying on the first or last.
export const stepFrom = (rows: Row[], openId: string | undefined, step: 1 | -1): Row | null => {
  const at = rows.findIndex(r => r.quest.id === openId)

  return rows[Math.max(0, Math.min(rows.length - 1, at === -1 ? 0 : at + step))] ?? null
}
