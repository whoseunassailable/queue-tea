import { describe, expect, it } from 'vitest'

import { typeOf } from './file_kind'
import type { FileKind, FileType } from './file_kind'

const TEXT: FileType = { kind: 'code', language: 'plaintext', label: 'Text' }
const SETTINGS: FileType = { kind: 'code', language: 'ini', label: 'Settings' }

/** What each path was read as, to compare with one type for all of them. */
const typesOf = (paths: string[]) => Object.fromEntries(paths.map(p => [p, typeOf(p)]))
const each = (paths: string[], type: FileType) => Object.fromEntries(paths.map(p => [p, type]))

type Line = [endings: string, kind: FileKind, language: string, label: string]

describe('what a file is, from its ending', () => {
  it.each<[string, Line[]]>([
    ['TypeScript and JavaScript', [['ts mts cts tsx', 'code', 'typescript', 'TypeScript'], ['js mjs cjs jsx', 'code', 'javascript', 'JavaScript']]],
    ['Python, Java, Dart and Go', [['py pyi', 'code', 'python', 'Python'], ['java', 'code', 'java', 'Java'], ['dart', 'code', 'dart', 'Dart'], ['go', 'code', 'go', 'Go']]],
    ['the C family and Rust', [['c h', 'code', 'c', 'C'], ['cpp cc cxx hpp hh', 'code', 'cpp', 'C++'], ['cs', 'code', 'csharp', 'C#'], ['rs', 'code', 'rust', 'Rust']]],
    ['Ruby, PHP, Swift and Kotlin', [['rb', 'code', 'ruby', 'Ruby'], ['php', 'code', 'php', 'PHP'], ['swift', 'code', 'swift', 'Swift'], ['kt kts', 'code', 'kotlin', 'Kotlin']]],
    ['SQL and scripts', [['sql', 'code', 'sql', 'SQL'], ['sh bash zsh', 'code', 'shell', 'Shell'], ['ps1 psm1', 'code', 'powershell', 'PowerShell'], ['bat cmd', 'code', 'bat', 'Batch']]],
    ['data and settings', [['json jsonc webmanifest', 'code', 'json', 'JSON'], ['yaml yml', 'code', 'yaml', 'YAML'], ['toml ini cfg conf', 'code', 'ini', 'Settings'], ['xml xsd plist', 'code', 'xml', 'XML']]],
    ['styles', [['css', 'code', 'css', 'CSS'], ['scss', 'code', 'scss', 'SCSS'], ['less', 'code', 'less', 'Less']]],
    ['pages and Markdown', [['html htm', 'page', 'html', 'HTML'], ['md markdown mdx', 'markdown', 'markdown', 'Markdown']]],
    ['images and PDF', [['svg', 'image', 'xml', 'SVG'], ['png jpg jpeg gif webp bmp ico avif', 'image', 'plaintext', 'Image'], ['pdf', 'pdf', 'plaintext', 'PDF']]],
    ['tables, notebooks and logs', [['csv', 'table', 'plaintext', 'CSV'], ['tsv', 'table', 'plaintext', 'TSV'], ['ipynb', 'notebook', 'json', 'Notebook'], ['log', 'log', 'plaintext', 'Log']]],
    ['Mermaid diagrams', [['mmd mermaid', 'diagram', 'plaintext', 'Mermaid diagram']]],
  ])('knows %s', (_, lines) => {
    for (const [endings, kind, language, label] of lines) {
      const paths = endings.split(' ').map(e => `src/thing.${e}`)

      expect(typesOf(paths)).toEqual(each(paths, { kind, language, label }))
    }
  })

  it('takes the ending after the last dot', () => {
    expect(typeOf('a.ts').label).toBe('TypeScript')
    expect(typeOf('timer.spec.ts').label).toBe('TypeScript')
    expect(typeOf('.eslintrc.json').label).toBe('JSON')
    expect(typeOf('notes.md.zip')).toEqual(TEXT)
  })

  it('compares endings without regard to case', () => {
    expect(typeOf('README.MD').kind).toBe('markdown')
    expect(typeOf('Photo.JPeG').kind).toBe('image')
  })
})

describe('what a file is, from its whole name', () => {
  it('knows a Dockerfile and a Makefile in any case', () => {
    expect(typesOf(['Dockerfile', 'app/DOCKERFILE'])).toEqual(each(['Dockerfile', 'app/DOCKERFILE'], { kind: 'code', language: 'dockerfile', label: 'Dockerfile' }))
    expect(typesOf(['Makefile', 'app/makefile'])).toEqual(each(['Makefile', 'app/makefile'], { kind: 'code', language: 'plaintext', label: 'Makefile' }))
  })

  it('knows the settings files that start with a dot', () => {
    const paths = ['.gitignore', '.npmrc', '.env', 'app/.GitIgnore', '.ENV', '.env.local', '.Env.Production']

    expect(typesOf(paths)).toEqual(each(paths, SETTINGS))
  })

  it('looks at the whole name before the ending', () => {
    expect(typeOf('.env.json')).toEqual(SETTINGS)
  })

  it('needs the whole name, not a part of it', () => {
    const paths = ['Dockerfile.dev', 'Makefile2', 'my.gitignore', '.environment', 'x.env', 'app.env.local']

    expect(typesOf(paths)).toEqual(each(paths, TEXT))
  })
})

describe('where the name is in a path', () => {
  it('looks only at what follows the last slash of either kind', () => {
    expect(typeOf('C:\\work\\app.py').label).toBe('Python')
    expect(typeOf('work/app\\main.rs').label).toBe('Rust')
    expect(typeOf('work\\app/main.go').label).toBe('Go')
  })

  it('takes nothing from the names of folders', () => {
    const paths = ['site.html/notes', 'C:\\a.py\\notes', 'Dockerfile/notes', '.env/notes']

    expect(typesOf(paths)).toEqual(each(paths, TEXT))
  })
})

describe('a file it does not know', () => {
  it.each([
    ['an ending that is not in the list', ['a.xyz', 'a.tar.gz', 'a.tss']],
    ['no dot at all', ['LICENSE', 'ts', 'src/json']],
    ['only a leading dot', ['.bashrc', '.ts', 'app/.json']],
    ['a dot at the very end', ['a.', 'a.ts.']],
    ["an ending that every object has", ['a.constructor', 'a.__proto__', 'a.toString', 'a.valueOf', 'a.hasOwnProperty']],
    ["a name that every object has", ['constructor', '__proto__', 'toString']],
  ])('is text with %s', (_, paths) => {
    for (const path of paths) expect({ path, type: typeOf(path) }).toEqual({ path, type: TEXT })
  })
})
