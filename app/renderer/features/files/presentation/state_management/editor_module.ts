type EditorModule = typeof import('../../data/monaco')
let loading: Promise<EditorModule> | null = null

// The editor is big, so it is loaded when a file is first shown, and once. One
// that failed to load is tried again the next time it is asked for.
export const editorModule = (): Promise<EditorModule> =>
  (loading ??= import('../../data/monaco').catch((err: unknown) => {
    loading = null
    throw err
  }))
