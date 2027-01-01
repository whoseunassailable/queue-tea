import { expect, it } from 'vitest'

import type { HelperAsk } from '../../../../shared/engine_api'
import { helperJob } from '../../../../renderer/test_support'
import { newAsks } from './new_asks'

const ask = (id: string): HelperAsk => ({ id, kind: 'permission', tool: 'Bash', what: 'x', why: null, detail: null, also: null, isCut: false })

it('names a job once for each thing it newly asks', () => {
  const look = newAsks()
  const job = helperJob({ helper: 'tea-dd', started: 1 })
  expect(look([job])).toEqual([])
  expect(look([{ ...job, asks: [ask('a')] }])).toMatchObject([{ helper: 'tea-dd' }])
  expect(look([{ ...job, asks: [ask('a')] }])).toEqual([])
  expect(look([{ ...job, asks: [ask('a'), ask('b')] }])).toHaveLength(1)
  expect(look([{ ...job, asks: [] }])).toEqual([])
  expect(look([{ ...job, started: 2, asks: [ask('a')] }])).toHaveLength(1)
})
