import { expect, it } from 'vitest'

import { looksSecret } from './secrets'

// Built from pieces, so no scanner takes this file for a leak.
const run = (length: number) => 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dF3gH5'.repeat(3).slice(0, length)

it.each([
  ['a private key', `-----BEGIN RSA ${'PRIVATE'} KEY-----`],
  ['an API key', `sk-${run(24)}`],
  ['an API key with a prefix', `sk-ant-api03-${run(40)}`],
  ['a GitHub token', `ghp_${run(36)}`],
  ['a fine-grained GitHub token', `github_pat_${run(40)}`],
  ['a Slack token', `xoxb-${run(24)}`],
  ['an AWS key', `AKIA${'ABCDEFGHIJKLMNOP'}`],
  ['a signed web token', `eyJ${run(20)}.eyJ${run(20)}.${run(20)}`],
  ['a password setting', `password = ${run(10)}`],
  ['a quoted key in JSON', `"api_key": "${run(12)}"`],
  ['a login inside an address', `postgres://me:${run(10)}@host/db`],
])('sees %s', (_name, text) => expect(looksSecret(`Use this:\n  - ${text} please`)).toBe(true))

it.each([
  'Fix the password field losing focus',
  'Rotate the API key before Friday',
  'See https://example.com/docs#token',
  'app/renderer/features/quests/presentation/pages/quests_page.tsx',
  'The sk-learn import is slow',
])('leaves ordinary words alone: %s', text => expect(looksSecret(text)).toBe(false))

// A quest can hold a pasted log, and the app waits while it is checked.
it.each(['sk-', 'a.', 'eyJ', 'http://a:', 'password '])('a long run of %j is checked at once', bit => {
  const started = performance.now()
  looksSecret(bit.repeat(Math.ceil(60_000 / bit.length)))
  expect(performance.now() - started).toBeLessThan(200)
})
