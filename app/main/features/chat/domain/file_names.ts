// Which files someone means when they say "open …": the exact path first, then
// the exact name, then a name or path that holds the words.
export const filesNamed = (words: string, paths: readonly string[]): string[] => {
  const wanted = words.trim().replaceAll('\\', '/').replace(/^\.?\//, '').toLowerCase()
  if (wanted === '') return []
  const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)
  const tests: ((path: string) => boolean)[] = [
    path => path === wanted,
    path => path.endsWith(`/${wanted}`) || nameOf(path) === wanted,
    path => nameOf(path).replace(/\.[^.]*$/, '') === wanted,
    path => path.includes(wanted),
  ]
  for (const test of tests) {
    const found = paths.filter(path => test(path.toLowerCase()))
    if (found.length > 0) return found
  }

  return []
}

const SECRET_NAMES = [
  /^\.env([._~-].*)?$|^\.envrc$|\.env$|^\.dev\.vars/,
  /\.(pem|key|p8|p12|pfx|keystore|jks|kdbx|ppk)$/,
  /^id_(rsa|dsa|ecdsa|ed25519)(?!.*\.(pub|md)$)/,
  /^(\.npmrc|\.yarnrc\.yml|\.netrc|\.pgpass|\.pypirc|\.htpasswd|\.git-credentials|\.vault-token)$/,
  /^credentials(\.(json|ya?ml|toml|ini))?$|^secrets?([._-].*)?\.(json|ya?ml|toml)$/,
  /^(client_secret|service[-_]?account).*\.json$|firebase-adminsdk.*\.json$/,
  /\.tfstate(\..+)?$|\.tfvars(\.json)?$/,
]

// Files that usually hold passwords or keys. No model reads one, not even one
// on this computer: what it reads can end up in its answer and be kept.
export const holdsSecrets = (path: string): boolean => {
  const lower = path.toLowerCase()
  const name = lower.slice(lower.lastIndexOf('/') + 1)

  if (/^(\.env|credentials|secrets?)\b.*[.-](example|sample|template)$/.test(name)) return false

  return SECRET_NAMES.some(one => one.test(name)) || /(^|\/)(\.docker\/config\.json|\.kube\/config)$/.test(lower)
}
