// Text that looks like a credential is never imported. A miss is possible, so
// the preview still shows the person every part before it is stored. Repeats are
// bounded, so a long pasted log can't hold the app up.
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:sk|pk|rk)[-_](?:[a-z0-9]{1,24}[-_]){0,6}[A-Za-z0-9]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\bA(?:KIA|SIA)[A-Z0-9]{16}\b/,
  /\bAIza[A-Za-z0-9_-]{30,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/,
  /\b(?:password|passwd|secret|api[-_ ]?key|access[-_ ]?token|auth[-_ ]?token)\b["']?\s*[:=]\s*["']?[^\s"']{6,}/i,
  /\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s:/@]+:[^\s@/]+@/i,
]

export const looksSecret = (text: string): boolean => SECRETS.some(pattern => pattern.test(text))
