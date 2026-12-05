import { expect, test } from 'claude-code/testing'

import { jsonFaultPlace } from '../../../../hooks/shared/records/domain/services/json_place'

test('JSON that reads has no fault place', () => {
  for (const text of ['{}', ' [ ] ', '{"a": [1, -2.5e+3, true, false, null, "x\\"\\u00e9"]}', '0', '"s"']) {
    expect(jsonFaultPlace(text)).toBeNull()
  }
})

test('a fault is placed at the first character that can’t be there, counted from 1', () => {
  expect(jsonFaultPlace('{ not json')).toEqual({ line: 1, column: 3 })
  expect(jsonFaultPlace('{bad')).toEqual({ line: 1, column: 2 })
  expect(jsonFaultPlace('[1, 2,]')).toEqual({ line: 1, column: 7 })
  expect(jsonFaultPlace('{"a": tru}')).toEqual({ line: 1, column: 10 })
  expect(jsonFaultPlace('{"a": 01}')).toEqual({ line: 1, column: 8 })
  expect(jsonFaultPlace('{"a": "\\x"}')).toEqual({ line: 1, column: 9 })
  expect(jsonFaultPlace('{"a": 1} x')).toEqual({ line: 1, column: 10 })
})

test('lines count from the newlines before the fault, and the column restarts on each', () => {
  expect(jsonFaultPlace('{\n  "a": 1,\n  "b": ]\n}')).toEqual({ line: 3, column: 8 })
  expect(jsonFaultPlace('{\r\n  "a" 1\r\n}')).toEqual({ line: 2, column: 7 })
})

test('text that stops short is placed just past its end', () => {
  expect(jsonFaultPlace('')).toEqual({ line: 1, column: 1 })
  expect(jsonFaultPlace('{"tasks": [')).toEqual({ line: 1, column: 12 })
  expect(jsonFaultPlace('{\n')).toEqual({ line: 2, column: 1 })
})

test('nesting too deep to read this way has no place rather than a wrong one', () => {
  expect(jsonFaultPlace('['.repeat(200_000))).toBeNull()
})
