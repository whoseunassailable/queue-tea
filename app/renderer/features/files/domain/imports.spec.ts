import { describe, expect, it } from 'vitest'

import { importsOf, passedOn, placesOf } from './imports'

describe('what a file brings in', () => {
  it('finds each way of writing it, once', () => {
    const text = `import { a } from './a'
import type { B } from "../b"
import './style.css'
import {
  c,
  d,
} from './many'
export * from './handed'
export { e } from './a'
const f = await import('./later')
const g = require( './old.js' )
import x from '.'
import y from '..'`
    expect(importsOf(text)).toEqual(['./a', '../b', './style.css', './many', './handed', './later', './old.js', '.', '..'])
  })

  it('leaves out packages, aliases and quotes that don’t match', () => {
    expect(importsOf(`import { h } from 'preact'\nimport z from '@/core'\nimport q from './a"\nconst from = 'x'`)).toEqual([])
  })

  it('tells what is only handed on', () => {
    expect(passedOn(`import { a } from './a'\nexport * from './b'\nexport * as c from './c'\nexport type { D } from './d'\nexport {\n  e,\n} from "./e"\nexport { f }\n`)).toEqual(['./b', './c', './d', './e'])
  })
})

describe('where an import may lead', () => {
  it('tries TypeScript first, then a folder’s index', () => {
    const places = placesOf('src/app/main.ts', './word')
    expect(places.slice(0, 3)).toEqual(['src/app/word.ts', 'src/app/word.tsx', 'src/app/word.d.ts'])
    expect(places).toContain('src/app/word/index.ts')
    expect(places.indexOf('src/app/word.js')).toBeLessThan(places.indexOf('src/app/word/index.ts'))
  })

  it('goes up folders, and never out of the realm’s', () => {
    expect(placesOf('src/app/main.ts', '../../types')[0]).toBe('types.ts')
    expect(placesOf('main.ts', '../secret')).toEqual([])
    expect(placesOf('src/main.ts', '../../secret/../main')).toEqual([])
  })

  it('takes a written ending as it is, and .js for the .ts it stands for', () => {
    expect(placesOf('a.ts', './b.ts')[0]).toBe('b.ts')
    expect(placesOf('a.ts', './b.js').slice(0, 4)).toEqual(['b.ts', 'b.tsx', 'b.d.ts', 'b.js'])
    expect(placesOf('a.ts', './file_store.spec')[0]).toBe('file_store.spec.ts')
  })

  it('reads a bare folder as its index', () => {
    expect(placesOf('src/a.ts', '.')[0]).toBe('src/index.ts')
    expect(placesOf('src/a.ts', '..')[0]).toBe('index.ts')
    expect(placesOf('src/deep/a.ts', '../')[0]).toBe('src/index.ts')
    expect(placesOf('src/deep/a.ts', '../')).not.toContain('src.ts')
  })
})
