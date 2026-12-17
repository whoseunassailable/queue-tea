import { BREWMARK_FIELDS, BREWMARK_RESULTS, BREWMARK_RUN_ID, BREWMARK_STATUS } from '../constants/brewmark'
import { BYTES } from '../constants/limits'
import type { Evidence } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { canonical } from './canonical'
import { seal } from './parse'
import { sha256, utf8 } from './sha256'

const FITS: Record<keyof typeof BREWMARK_FIELDS, (v: unknown) => boolean> = {
  text: v => typeof v === 'string' && utf8(v).length <= BYTES.name,
  number: v => typeof v === 'number' && Number.isFinite(v),
  flag: v => typeof v === 'boolean',
}

// One result row as observed evidence of an attempt: its status, what that
// status means, and the allowed fields. null stays null: an unknown value.
export const brewmarkEvidence = (row: unknown, source: string, realm: string, created: string): Result<Evidence> => {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return fail({ code: 'invalid_field', field: '$' })
  const r = row as Record<string, unknown>
  if (typeof r.id !== 'string' || !BREWMARK_RUN_ID.test(r.id)) return fail({ code: 'invalid_field', field: 'id' })
  if (typeof r.status !== 'string' || !Object.hasOwn(BREWMARK_STATUS, r.status)) {
    return fail({ code: 'unknown_version', kind: 'evidence', found: r.status })
  }
  const kept: Record<string, unknown> = { status: r.status, meaning: BREWMARK_STATUS[r.status] }
  for (const [type, keys] of Object.entries(BREWMARK_FIELDS) as [keyof typeof BREWMARK_FIELDS, readonly string[]][]) {
    for (const key of keys.filter(k => Object.hasOwn(r, k))) {
      if (r[key] !== null && !FITS[type](r[key])) return fail({ code: 'invalid_field', field: key })
      kept[key] = r[key]
    }
  }
  const text = canonical(kept)
  if (!text.ok) return text

  return seal<'evidence'>({
    version: 1,
    kind: 'evidence',
    id: `brewmark-${r.id}`,
    realm,
    provenance: 'observed',
    created,
    source: `${source}, result ${r.id}`,
    text: text.value,
  })
}

// Reads a BrewMark results file the person chose, one evidence record per
// attempt, for exploratory comparison only: evidence never qualifies a
// profile. A file whose hash isn't pinned is an unknown version.
export const readBrewmarkResults = (text: string, realm: string, created: string): Result<Evidence[]> => {
  const sum = `sha256:${sha256(utf8(text))}`
  const source = Object.hasOwn(BREWMARK_RESULTS, sum) ? BREWMARK_RESULTS[sum] : undefined
  if (source === undefined) return fail({ code: 'unknown_version', kind: 'evidence', found: sum })
  const evidence: Evidence[] = []
  for (const [i, line] of text.split('\n').entries()) {
    if (line.trim() === '') continue
    let row: unknown
    try {
      row = JSON.parse(line)
    } catch {
      // The error itself says nothing more than where; the caller shows the path.
      return fail({ code: 'not_json', path: `$[${i}]` })
    }
    const read = brewmarkEvidence(row, source, realm, created)
    if (!read.ok) return read
    evidence.push(read.value)
  }

  return { ok: true, value: evidence }
}
