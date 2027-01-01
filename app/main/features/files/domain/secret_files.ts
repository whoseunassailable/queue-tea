// Folders that hold keys or what an app keeps about a person, and the sign-ins of
// Claude Code, Codex, GitHub, Docker and Kubernetes.
const SECRET_PLACES = /(^|\/)(\.(ssh|gnupg|aws|azure|queue-tea)\/|\.claude\/\.credentials\.json$|\.codex\/auth\.json$|gh\/hosts\.yml$|\.docker\/config\.json$|\.kube\/config$)/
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

  if (SECRET_PLACES.test(lower)) return true
  if (/^(\.env|credentials|secrets?)\b.*[.-](example|sample|template)$/.test(name)) return false

  return SECRET_NAMES.some(one => one.test(name))
}
