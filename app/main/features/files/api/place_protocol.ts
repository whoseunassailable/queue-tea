import { NOTE_FILE_SCHEME } from '../../../../shared/note_attachments'
import type { filesApi } from './files_api'

const PDF = '%PDF-'

// A PDF of a realm's folder, for the browser's own reader: the only kind of
// file that becomes a document in a frame. It passes the same checks as every
// other read of a place.
export const placeFileResponse = async (url: URL, files: Pick<ReturnType<typeof filesApi>, 'readFile'>): Promise<Response> => {
  if (url.protocol !== `${NOTE_FILE_SCHEME}:` || url.hostname !== 'folder' || url.port !== '' || url.username !== '' || url.password !== '' || url.search !== '') return new Response(null, { status: 400 })
  let parts: string[]
  try {
    parts = url.pathname.split('/').slice(1).map(decodeURIComponent)
  } catch {
    return new Response(null, { status: 400 })
  }
  const [realm, quest, ...path] = parts
  const answer = await files.readFile({ realm, questId: quest === '-' ? null : quest }, path.join('/'))
  if (!answer.ok) return new Response(null, { status: 404 })
  const bytes = answer.data.kind === 'bytes' ? Buffer.from(answer.data.data, 'base64') : null
  if (bytes === null || bytes.subarray(0, PDF.length).toString('latin1') !== PDF) return new Response(null, { status: 415 })

  return new Response(new Uint8Array(bytes), { headers: {
    'Content-Type': 'application/pdf',
    'Content-Length': String(bytes.length),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  } })
}
