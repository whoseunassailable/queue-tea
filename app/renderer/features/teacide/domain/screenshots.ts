import { extensionOf, NOTE_FILE_LIMIT } from '../../../../shared/note_attachments'
import { TEACIDE_IMAGE_TYPES } from '../../../../shared/teacide'
import { t } from '../../../l10n/en'

export const SHOT_ACCEPT = 'image/png,image/jpeg,image/gif,image/webp'

// The reason a file can't be a screenshot, or undefined when it can.
export const shotError = (file: { name: string; type: string; size: number }): string | undefined => {
  const extension = extensionOf(file.name).replace(/^jpeg$/, 'jpg')
  const typeOk = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)
  if (!typeOk && !(file.type === '' && (TEACIDE_IMAGE_TYPES as readonly string[]).includes(extension))) return t.teacide.notImage
  if (file.size >= NOTE_FILE_LIMIT) return t.files.fileSize

  return undefined
}

// A pasted picture has no useful name; main needs one with an extension.
export const pastedName = (type: string): string => `pasted.${type === 'image/jpeg' ? 'jpg' : (type.split('/')[1] ?? 'png')}`

// FileReader works in both the sandboxed window and the component tests.
export const bytesOf = (file: Blob): Promise<Uint8Array> =>
  new Promise((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => fail(reader.error ?? new Error('reading a file failed'))
    reader.onabort = () => fail(new Error('reading a file was aborted'))
    reader.readAsArrayBuffer(file)
  })
