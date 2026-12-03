import type { Note } from '../../../../shared/notes'
import type { Finding, FiledQuest } from '../../../../shared/teacide'
import type { Task } from '../../../../../types'
import { findingLineOf } from './brew_note'

const plain = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()

// The quests each sent finding became. BrewQuest links every quest it files to
// the note, with the checklist line it came from; a finding's quest is one
// whose line is the finding's own, or starts with its title, or whose
// description quotes the finding's id. A quest filed with no line and no quote
// of the finding (a parent, say) belongs to none of them.
export const filedQuestsOf = (findings: readonly Finding[], notes: readonly Pick<Note, 'id' | 'quests'>[], tasks: readonly Pick<Task, 'id' | 'title' | 'state' | 'description'>[]): Record<string, FiledQuest[]> => {
  const filed: Record<string, FiledQuest[]> = {}
  for (const f of findings) {
    if (f.status !== 'sent' || f.note === null) continue
    const note = notes.find(n => n.id === f.note?.id)
    if (note === undefined) continue
    const own = plain(findingLineOf(f))
    const title = plain(f.title)
    const quests: FiledQuest[] = []
    for (const q of note.quests) {
      const task = tasks.find(one => one.id === q.id)
      if (task === undefined || quests.some(one => one.id === task.id)) continue
      const item = q.item === null ? null : plain(q.item)
      const isOwn = item !== null && (item === own || item === title || item.startsWith(`${title} (`))
      if (isOwn || (task.description ?? '').includes(f.id)) quests.push({ id: task.id, title: task.title, state: task.state })
    }
    if (quests.length > 0) filed[f.id] = quests
  }

  return filed
}
