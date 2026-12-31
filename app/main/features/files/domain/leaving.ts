import { SAVE_ON_LEAVING_MS } from '../../../core/constants'

export type LeavingAnswer = 'save' | 'drop' | 'stay'
type Parts = {
  // Asks the window to save: every file, or only those that save by themselves.
  saveAll: (isEvery: boolean) => void
  ask: (names: readonly string[]) => Promise<LeavingAnswer>
  // Some couldn't be saved: a newer file is on the disk, or it can't be written.
  tellUnsaved: (names: readonly string[]) => Promise<void>
}
export type Leaving = ReturnType<typeof createLeaving>

// The files with words in them that no disk has yet, as the window last said,
// and what happens to them when the window closes or the app quits.
export const createLeaving = ({ saveAll, ask, tellUnsaved }: Parts) => {
  let names: readonly string[] = []
  let answered: (() => void) | null = null

  const save = async (isEvery: boolean) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const answer = new Promise<void>(resolve => {
      answered = resolve
      // A window that doesn't answer isn't waited for: the question comes next.
      timer = setTimeout(resolve, SAVE_ON_LEAVING_MS)
    })
    saveAll(isEvery)
    await answer
    clearTimeout(timer)
    answered = null
  }

  return {
    hasUnsaved: () => names.length > 0,
    heard: (now: readonly string[], isAnswer: boolean) => {
      names = now
      if (isAnswer) answered?.()
    },
    // Whether the files are settled, so the window may go.
    mayGo: async (): Promise<boolean> => {
      if (names.length === 0) return true
      await save(false)
      if (names.length === 0) return true
      const answer = await ask(names)
      if (answer === 'stay') return false
      if (answer === 'save') {
        await save(true)
        if (names.length > 0) {
          await tellUnsaved(names)

          return false
        }
      }

      return true
    },
  }
}
