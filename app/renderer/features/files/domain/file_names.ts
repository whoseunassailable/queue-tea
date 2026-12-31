import { t } from '../../../l10n/en'

const BAD = /[<>:"|?*\\\u0000-\u001f]/

// Why a name can't be given to a file or folder, or undefined when it can. The
// name may hold / to make it in a folder. Main checks it again.
export const nameError = (name: string, taken: readonly string[] = []): string | undefined => {
  const parts = name.trim().split('/')
  if (name.trim() === '') return t.code.nameRequired
  if (parts.some(part => part === '' || part === '.' || part === '..' || BAD.test(part) || /[. ]$/.test(part))) return t.code.nameBad

  return taken.includes(name.trim()) ? t.code.nameTaken(name.trim()) : undefined
}
