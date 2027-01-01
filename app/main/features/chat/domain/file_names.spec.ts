import { describe, expect, it } from 'vitest'

import { filesNamed, holdsSecrets } from './file_names'

const PATHS = ['src/parser.ts', 'src/old/parser.ts', 'src/parser.spec.ts', 'parser.ts', 'docs/Parser notes.md', 'src/word.ts']

describe('which files someone means', () => {
  it('takes the exact path before the same name elsewhere', () => {
    expect(filesNamed('src/parser.ts', PATHS)).toEqual(['src/parser.ts'])
    expect(filesNamed(' ./src\\parser.ts ', PATHS)).toEqual(['src/parser.ts'])
    expect(filesNamed('parser.ts', PATHS)).toEqual(['parser.ts'])
  })

  it('then every file with that name, with or without its ending', () => {
    expect(filesNamed('old/parser.ts', PATHS)).toEqual(['src/old/parser.ts'])
    expect(filesNamed('WORD', PATHS)).toEqual(['src/word.ts'])
    expect(filesNamed('parser', PATHS)).toEqual(['src/parser.ts', 'src/old/parser.ts', 'parser.ts'])
  })

  it('then any path that holds the words, and none for nothing', () => {
    expect(filesNamed('parser no', PATHS)).toEqual(['docs/Parser notes.md'])
    expect(filesNamed('lamp', PATHS)).toEqual([])
    expect(filesNamed('  ', PATHS)).toEqual([])
  })
})

describe('files that may hold passwords or keys', () => {
  it('knows the usual ones, in any folder and any case', () => {
    const secret = ['.env', 'app/.env', '.ENV.local', '.env.production', 'cert/server.PEM', 'server.key', 'a.p12', 'a.pfx', 'keys.kdbx', '.ssh/id_rsa', 'id_ed25519', '.npmrc', '.netrc', 'credentials', 'aws/credentials.json', 'secret.yml', 'config/secrets.json']
    expect(secret.filter(path => !holdsSecrets(path))).toEqual([])
  })

  it('leaves out the examples and files that only sound alike', () => {
    const fine = ['.env.example', '.env.sample', '.env.template', 'env.ts', 'src/key.ts', 'keyboard.ts', 'secrets.ts', 'src/credentials.ts', 'id_rsa.md', 'readme.md']
    expect(fine.filter(holdsSecrets)).toEqual([])
  })
})

it.each(['prod.env', '.envrc', '.git-credentials', '.vault-token', 'home/.docker/config.json', 'service-account.json', 'terraform.tfstate', 'terraform.tfstate.backup', '.htpasswd', 'keys/server.ppk'])('no model reads %s', path => {
  expect(holdsSecrets(path)).toBe(true)
})
it.each(['environment.ts', 'src/config.json', 'env.d.ts', 'token.ts', '.env.example', 'keyboard.key.md'])('a model may read %s', path => {
  expect(holdsSecrets(path)).toBe(false)
})
