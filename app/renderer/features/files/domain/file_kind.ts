export type FileKind =
  'code'
  | 'markdown'
  | 'page'
  | 'image'
  | 'pdf'
  | 'table'
  | 'notebook'
  | 'log'
  | 'diagram'

export type FileType = { kind: FileKind; language: string; label: string }

// By a file's ending, in lower case.
const BY_ENDING: Record<string, FileType> = {
  ts:   { kind: 'code', language: 'typescript', label: 'TypeScript' },
  mts:  { kind: 'code', language: 'typescript', label: 'TypeScript' },
  cts:  { kind: 'code', language: 'typescript', label: 'TypeScript' },
  tsx:  { kind: 'code', language: 'typescript', label: 'TypeScript' },

  js:   { kind: 'code', language: 'javascript', label: 'JavaScript' },
  mjs:  { kind: 'code', language: 'javascript', label: 'JavaScript' },
  cjs:  { kind: 'code', language: 'javascript', label: 'JavaScript' },
  jsx:  { kind: 'code', language: 'javascript', label: 'JavaScript' },

  py:   { kind: 'code', language: 'python', label: 'Python' },
  pyi:  { kind: 'code', language: 'python', label: 'Python' },

  java: { kind: 'code', language: 'java', label: 'Java' },

  dart: { kind: 'code', language: 'dart', label: 'Dart' },

  c:    { kind: 'code', language: 'c', label: 'C' },
  h:    { kind: 'code', language: 'c', label: 'C' },

  cpp:  { kind: 'code', language: 'cpp', label: 'C++' },
  cc:   { kind: 'code', language: 'cpp', label: 'C++' },
  cxx:  { kind: 'code', language: 'cpp', label: 'C++' },
  hpp:  { kind: 'code', language: 'cpp', label: 'C++' },
  hh:   { kind: 'code', language: 'cpp', label: 'C++' },

  cs:   { kind: 'code', language: 'csharp', label: 'C#' },

  rs:   { kind: 'code', language: 'rust', label: 'Rust' },

  go:   { kind: 'code', language: 'go', label: 'Go' },

  rb:   { kind: 'code', language: 'ruby', label: 'Ruby' },

  php:  { kind: 'code', language: 'php', label: 'PHP' },

  swift:{ kind: 'code', language: 'swift', label: 'Swift' },

  kt:   { kind: 'code', language: 'kotlin', label: 'Kotlin' },
  kts:  { kind: 'code', language: 'kotlin', label: 'Kotlin' },

  sql:  { kind: 'code', language: 'sql', label: 'SQL' },

  sh:   { kind: 'code', language: 'shell', label: 'Shell' },
  bash: { kind: 'code', language: 'shell', label: 'Shell' },
  zsh:  { kind: 'code', language: 'shell', label: 'Shell' },

  ps1:  { kind: 'code', language: 'powershell', label: 'PowerShell' },
  psm1: { kind: 'code', language: 'powershell', label: 'PowerShell' },

  bat:  { kind: 'code', language: 'bat', label: 'Batch' },
  cmd:  { kind: 'code', language: 'bat', label: 'Batch' },

  json: { kind: 'code', language: 'json', label: 'JSON' },
  jsonc:{ kind: 'code', language: 'json', label: 'JSON' },
  webmanifest:{ kind: 'code', language: 'json', label: 'JSON' },

  yaml: { kind: 'code', language: 'yaml', label: 'YAML' },
  yml:  { kind: 'code', language: 'yaml', label: 'YAML' },

  toml: { kind: 'code', language: 'ini', label: 'Settings' },
  ini:  { kind: 'code', language: 'ini', label: 'Settings' },
  cfg:  { kind: 'code', language: 'ini', label: 'Settings' },
  conf: { kind: 'code', language: 'ini', label: 'Settings' },

  xml:  { kind: 'code', language: 'xml', label: 'XML' },
  xsd:  { kind: 'code', language: 'xml', label: 'XML' },
  plist:{ kind: 'code', language: 'xml', label: 'XML' },

  css:  { kind: 'code', language: 'css', label: 'CSS' },

  scss: { kind: 'code', language: 'scss', label: 'SCSS' },

  less: { kind: 'code', language: 'less', label: 'Less' },

  html: { kind: 'page', language: 'html', label: 'HTML' },
  htm:  { kind: 'page', language: 'html', label: 'HTML' },

  md:   { kind: 'markdown', language: 'markdown', label: 'Markdown' },
  markdown:{ kind: 'markdown', language: 'markdown', label: 'Markdown' },
  mdx:  { kind: 'markdown', language: 'markdown', label: 'Markdown' },

  mmd:  { kind: 'diagram', language: 'plaintext', label: 'Mermaid diagram' },
  mermaid:{ kind: 'diagram', language: 'plaintext', label: 'Mermaid diagram' },

  svg:  { kind: 'image', language: 'xml', label: 'SVG' },

  png:  { kind: 'image', language: 'plaintext', label: 'Image' },
  jpg:  { kind: 'image', language: 'plaintext', label: 'Image' },
  jpeg: { kind: 'image', language: 'plaintext', label: 'Image' },
  gif:  { kind: 'image', language: 'plaintext', label: 'Image' },
  webp: { kind: 'image', language: 'plaintext', label: 'Image' },
  bmp:  { kind: 'image', language: 'plaintext', label: 'Image' },
  ico:  { kind: 'image', language: 'plaintext', label: 'Image' },
  avif: { kind: 'image', language: 'plaintext', label: 'Image' },

  pdf:  { kind: 'pdf', language: 'plaintext', label: 'PDF' },

  csv:  { kind: 'table', language: 'plaintext', label: 'CSV' },

  tsv:  { kind: 'table', language: 'plaintext', label: 'TSV' },

  ipynb:{ kind: 'notebook', language: 'json', label: 'Notebook' },

  log:  { kind: 'log', language: 'plaintext', label: 'Log' }
}

export const typeOf: (path: string) => FileType = path => {
  const parts = path.split(/[\\\/]/)
  const name = parts[parts.length - 1] ?? ''
  const lowerName = name.toLowerCase()

  // Whole name rules
  if (lowerName === 'dockerfile') {
    return { kind: 'code', language: 'dockerfile', label: 'Dockerfile' }
  }

  if (lowerName === 'makefile') {
    return { kind: 'code', language: 'plaintext', label: 'Makefile' }
  }

  if (lowerName === '.gitignore' || lowerName === '.npmrc') {
    return { kind: 'code', language: 'ini', label: 'Settings' }
  }

  if (lowerName === '.env' || lowerName.startsWith('.env.')) {
    return { kind: 'code', language: 'ini', label: 'Settings' }
  }

  const dotIdx = name.lastIndexOf('.')
  const ext = dotIdx > 0 && dotIdx < name.length - 1
    ? name.slice(dotIdx + 1).toLowerCase()
    : ''


  const matched = Object.prototype.hasOwnProperty.call(BY_ENDING, ext)
    ? BY_ENDING[ext]
    : undefined
  if (matched) {
    return matched
  }

  // No dot or hidden file or trailing dot
  return { kind: 'code', language: 'plaintext', label: 'Text' }
}
