import type { Logger } from '../../../core/logger'
import { calendarApi } from '../../calendar/api/calendar_api'
import { notesApi } from '../../notes/api/notes_api'
import type { TasksDeps } from '../../tasks/api/scope'
import type { CloudAsk, CloudTalk } from '../data/cloud_talk'

// For tests: the realm's real notes and calendar, and minds that aren't on this
// computer played by a function.
export const chatSides = (deps: TasksDeps & { log: Logger; home: string }) => {
  let id = 0

  return {
    notes: notesApi({ ...deps, newNoteId: () => `n-${id++}`, reveal: () => {} }),
    calendar: calendarApi({ ...deps, newId: () => `e-${id++}`, zone: () => 'UTC', pickIcsFile: async () => null, sizeOf: async () => 0, chooseIcsSave: async () => null } as unknown as Parameters<typeof calendarApi>[0]),
    zone: () => 'UTC',
    wake: async () => {},
  }
}

export const cloudOf = (answer: (ask: CloudAsk, who: 'claude' | 'chatgpt') => Promise<string>): { claude: CloudTalk; chatgpt: CloudTalk } => ({
  claude: ask => answer(ask, 'claude'), chatgpt: ask => answer(ask, 'chatgpt'),
})
