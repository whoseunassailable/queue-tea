import type { Task } from '../../../../../types'
import {
  CURATED_PROVENANCES,
  LINE_BREAK,
  OBSERVATION_LABEL,
  QUEST_PARTS,
  QUEST_SOURCE_PREFIX,
  TRACE_LABEL,
  TRACE_SLOTS,
  VALUE_INDENT,
  WHO,
} from '../constants/evidence_text'
import { BYTES } from '../constants/limits'
import type { Provenance } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { utf8 } from './sha256'

export type QuestPart = (typeof QUEST_PARTS)[number]['part']
export type TraceSlot = (typeof TRACE_SLOTS)[number]
export type QuestInput = Pick<Task, 'id' | 'state' | 'title' | 'messages' | 'description' | 'criteria' | 'files' | 'checkpoint'>

// One explicit pick: a done quest, read from its Realm's record, or a note the person wrote.
export type Selection =
  | { kind: 'quest'; quest: QuestInput; redact: readonly QuestPart[] }
  | { kind: 'observation'; source: string; provenance: (typeof CURATED_PROVENANCES)[number]; text: string }

export type PartState = 'present' | 'none' | 'unknown' | 'redacted'
// value is what the record holds, kept for the screen even when redacted; null for none and unknown.
export type PreviewPart = { part: QuestPart | 'observation'; state: PartState; value: string | null }
export type SlotState = 'present' | 'unknown' | 'redacted'

export type ImportPreview = {
  provenance: Provenance
  source: string
  parts: PreviewPart[]
  trace: Record<TraceSlot, SlotState>
  // Exactly what will be stored, and its UTF-8 size; seal refuses it over BYTES.evidence.
  text: string
  bytes: number
}

const PART_NAMES: readonly string[] = QUEST_PARTS.map(p => p.part)
const TEXT_PARTS: readonly QuestPart[] = ['title', 'description']

// The shared record parser passes these fields through unchecked, so each is read defensively.
const field = (v: unknown, key: string): unknown => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>)[key] : undefined)

const READ: Record<QuestPart, (quest: unknown) => unknown> = {
  title: q => field(q, 'title'),
  request: q => field(q, 'messages'),
  // A description the person left out is null: none, not unknown.
  description: q => (field(q, 'description') === null ? '' : field(q, 'description')),
  criteria: q => field(q, 'criteria'),
  filesChanged: q => field(field(q, 'files'), 'changed'),
  filesRead: q => field(field(q, 'files'), 'read'),
  decisions: q => field(field(q, 'checkpoint'), 'decisions'),
  rejected: q => field(field(q, 'checkpoint'), 'rejected'),
}

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string')

const readPart = (quest: unknown, part: QuestPart, redact: readonly QuestPart[]): PreviewPart => {
  const v = READ[part](quest)
  const value = TEXT_PARTS.includes(part)
    ? typeof v === 'string' ? v : undefined
    : isStrings(v) ? v.map(x => `- ${x}`).join('\n') : undefined
  if (value === undefined) return { part, state: 'unknown', value: null }
  if (value.trim() === '') return { part, state: 'none', value: null }

  return { part, state: redact.includes(part) ? 'redacted' : 'present', value }
}

// Every value line is indented, so no value can forge a heading or the trace line.
const block = (heading: string, part: PreviewPart): string =>
  part.state === 'present' && part.value !== null
    ? [`${heading}:`, ...part.value.split(LINE_BREAK).map(line => VALUE_INDENT + line)].join('\n')
    : `${heading}: ${part.state}`

const render = (trace: Record<TraceSlot, SlotState>, blocks: string[]): string =>
  [`${TRACE_LABEL}: ${TRACE_SLOTS.map(slot => `${slot} ${trace[slot]}`).join('; ')}.`, ...blocks].join('\n')

const ALL_UNKNOWN = Object.fromEntries(TRACE_SLOTS.map(slot => [slot, 'unknown'])) as Record<TraceSlot, SlotState>

const finish = (provenance: Provenance, source: string, parts: PreviewPart[], trace: Record<TraceSlot, SlotState>, blocks: string[]): ImportPreview => {
  const text = render(trace, blocks)

  return { provenance, source, parts, trace, text, bytes: utf8(text).length }
}

// What an import would store, part by part. A quest fills only the input
// slot: the record holds no pinned profile, no model output and no
// independent verification, and the files Claude read aren't the context it
// was given. Pure; never throws, and never changes the selection.
export const previewImport = (selection: Selection): Result<ImportPreview> => {
  if (selection.kind === 'observation') {
    const { source, provenance, text } = selection
    if (!(CURATED_PROVENANCES as readonly unknown[]).includes(provenance)) return fail({ code: 'invalid_field', field: 'provenance' })
    // seal's source check, early, so the form shows it; oversized text still previews, with its bytes, so it can be redacted.
    if (typeof source !== 'string' || source.trim() === '' || utf8(source).length > BYTES.name) return fail({ code: 'invalid_field', field: 'source' })
    if (typeof text !== 'string' || text.trim() === '') return fail({ code: 'invalid_field', field: 'text' })
    const part: PreviewPart = { part: 'observation', state: 'present', value: text }

    return { ok: true, value: finish(provenance, source, [part], ALL_UNKNOWN, [block(`${OBSERVATION_LABEL}, ${provenance}`, part)]) }
  }

  const { quest, redact } = selection
  const state = field(quest, 'state')
  if (state !== 'done') return fail({ code: 'not_done', found: String(state) })
  const id = field(quest, 'id')
  if (typeof id !== 'string') return fail({ code: 'invalid_field', field: 'source' })
  if (!Array.isArray(redact) || !redact.every(p => PART_NAMES.includes(p))) return fail({ code: 'invalid_field', field: 'redact' })

  const parts = QUEST_PARTS.map(({ part }) => readPart(quest, part, redact))
  const inputs = parts.filter((_, i) => QUEST_PARTS[i]?.slot === 'input').map(p => p.state)
  const input: SlotState = inputs.includes('present') ? 'present' : inputs.includes('redacted') ? 'redacted' : 'unknown'
  const blocks = QUEST_PARTS.map(({ label, who }, i) => block(`${label}, ${WHO[who]}`, parts[i] as PreviewPart))

  return { ok: true, value: finish('observed', QUEST_SOURCE_PREFIX + id, parts, { ...ALL_UNKNOWN, input }, blocks) }
}
