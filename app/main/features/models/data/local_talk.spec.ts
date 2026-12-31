import { createServer } from 'node:http'
import type { Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { localTalk, ModelQuiet } from './local_talk'
import type { TalkAsk } from './local_talk'

// Ollama as it answers over the wire: one JSON object a line.
let server: Server
let answer: (response: ServerResponse) => void
let asked: Record<string, unknown>
const port = () => (server.address() as AddressInfo).port
const line = (value: unknown) => `${JSON.stringify(value)}\n`
const END = line({ message: { content: '' }, done: true, done_reason: 'stop' })
const ask = (over: Partial<TalkAsk> = {}): TalkAsk => ({ model: 'm', messages: [{ role: 'user', content: 'Hi' }], tools: [], signal: new AbortController().signal, onText: () => {}, onHeard: () => {}, ...over })

beforeEach(async () => {
  server = createServer((request, response) => {
    let body = ''
    request.on('data', piece => { body += String(piece) })
    request.on('end', () => {
      asked = JSON.parse(body) as Record<string, unknown>
      answer(response)
    })
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
})
afterEach(() => {
  server.closeAllConnections()
  server.close()
})

describe('talking to a model on this computer', () => {
  it('hands on its words as they come, cut anywhere, without its thinking', async () => {
    const whole = Buffer.from(line({ message: { thinking: 'hm ' } }) + line({ message: { content: 'Tea, ' } }) + line({ message: { content: 'größer' } }) + END)
    answer = response => {
      // In pieces of five bytes, so lines and letters are cut in the middle.
      for (let i = 0; i < whole.length; i += 5) response.write(whole.subarray(i, i + 5))
      response.end()
    }
    const seen: string[] = []
    expect(await localTalk(port())(ask({ onText: text => seen.push(text) }))).toEqual({ text: 'Tea, größer', thinking: 'hm ', calls: [], isCut: false })
    expect(seen).toEqual(['Tea, ', 'Tea, größer'])
  })

  it('says once that the model began, however many pieces come', async () => {
    answer = response => {
      response.write(line({ message: { thinking: 'hm' } }))
      setTimeout(() => response.write(line({ message: { content: 'Tea' } })), 30)
      setTimeout(() => response.end(END), 60)
    }
    const onHeard = vi.fn()
    await localTalk(port())(ask({ onHeard }))
    expect(onHeard).toHaveBeenCalledTimes(1)
  })

  it('sets no limit on the answer and leaves thinking on', async () => {
    answer = response => response.end(END)
    await localTalk(port())(ask())
    expect(asked).not.toHaveProperty('think')
    expect(asked.options).not.toHaveProperty('num_predict')
    expect(asked.truncate).toBe(false)
  })

  it('leaves out thinking that a model writes in its answer', async () => {
    answer = response => response.end(line({ message: { content: 'so it is\n</think>\n\nFour.' } }) + END)
    expect((await localTalk(port())(ask())).text).toBe('Four.')
  })

  it('takes its calls, says when it was cut off, and fails when Ollama does', async () => {
    answer = response => response.end(line({ message: { tool_calls: [{ function: { name: 'read_file', arguments: { path: 'a.ts' } } }, { function: {} }] } }) + line({ done: true, done_reason: 'length' }))
    expect(await localTalk(port())(ask())).toMatchObject({ calls: [{ function: { name: 'read_file', arguments: { path: 'a.ts' } } }], isCut: true })
    answer = response => response.end(line({ error: 'out of memory' }))
    await expect(localTalk(port())(ask())).rejects.toThrow('out of memory')
    answer = response => response.end(line({ message: { content: 'half' } }))
    await expect(localTalk(port())(ask())).rejects.toThrow('before the end')
  })

  it('says when the model has begun, once, and gives up on one that never does', async () => {
    const onHeard = vi.fn()
    answer = response => { response.flushHeaders(); response.write(line({ message: { thinking: 'a' } })); response.write(line({ message: { thinking: 'b' } })); response.end(END) }
    await localTalk(port())(ask({ onHeard }))
    expect(onHeard).toHaveBeenCalledTimes(1)
    answer = () => {}
    await expect(localTalk(port(), 60)(ask({ onHeard }))).rejects.toBeInstanceOf(ModelQuiet)
    expect(onHeard).toHaveBeenCalledTimes(1)
  })

  it('gives up on one that stops in the middle, but not on one that goes on slowly', async () => {
    answer = response => void response.write(line({ message: { content: 'half' } }))
    await expect(localTalk(port(), 60)(ask())).rejects.toBeInstanceOf(ModelQuiet)
    answer = response => {
      let n = 0
      const timer = setInterval(() => {
        n += 1
        response.write(line({ message: { content: `${n}` } }))
        if (n === 5) { clearInterval(timer); response.end(END) }
      }, 60)
    }
    expect((await localTalk(port(), 200)(ask())).text).toBe('12345')
  })

  it('stops when it is told to', async () => {
    const stop = new AbortController()
    answer = response => { response.write(line({ message: { content: 'x' } })); stop.abort() }
    const talked = localTalk(port())(ask({ signal: stop.signal }))
    await expect(talked).rejects.not.toBeInstanceOf(ModelQuiet)
  })
})
