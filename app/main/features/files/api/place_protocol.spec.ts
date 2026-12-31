import { describe, expect, it, vi } from 'vitest'

import { placeFileResponse } from './place_protocol'

const files = (text: string) => ({ readFile: vi.fn(async () => ({ ok: true as const, data: { kind: 'bytes' as const, data: Buffer.from(text, 'latin1').toString('base64'), bytes: text.length, stamp: 's' } })) })

describe('a PDF for the frame', () => {
  it('is read through the place’s own checks, its name put back as it was', async () => {
    const from = files('%PDF-1.7 …')
    const answer = await placeFileResponse(new URL('note-file://folder/demo-1/q-1/docs/a%20b.pdf'), from)
    expect(answer.status).toBe(200)
    expect(answer.headers.get('Content-Type')).toBe('application/pdf')
    expect(from.readFile).toHaveBeenCalledWith({ realm: 'demo-1', questId: 'q-1' }, 'docs/a b.pdf')
    await placeFileResponse(new URL('note-file://folder/demo-1/-/a.pdf'), from)
    expect(from.readFile).toHaveBeenLastCalledWith({ realm: 'demo-1', questId: null }, 'a.pdf')
  })

  it('serves nothing else, whatever it is called', async () => {
    expect((await placeFileResponse(new URL('note-file://folder/demo-1/-/page.pdf'), files('<script>'))).status).toBe(415)
    expect((await placeFileResponse(new URL('note-file://folder/demo-1/-/a.pdf?x=1'), files('%PDF-'))).status).toBe(400)
    expect((await placeFileResponse(new URL('note-file://folder/demo-1/-/%E0%A4%A'), files('%PDF-'))).status).toBe(400)
    // An encoded slash becomes part of the path, which the read then judges.
    const from = files('%PDF-')
    await placeFileResponse(new URL('note-file://folder/demo-1/-/..%2F..%2Fa.pdf'), from)
    expect(from.readFile).toHaveBeenCalledWith({ realm: 'demo-1', questId: null }, '../../a.pdf')
  })
})
