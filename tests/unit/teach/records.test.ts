import { expect, test } from 'claude-code/testing'

import { HASH_PATTERN } from '../../../hooks/features/teach/domain/constants/limits'
import type { Kind } from '../../../hooks/features/teach/domain/entities/records'
import type { TeachError } from '../../../hooks/features/teach/domain/entities/teach_error'
import { parseRecord, seal } from '../../../hooks/features/teach/domain/services/parse'
import {
  BASELINE,
  EVIDENCE,
  KINDS,
  MALFORMED,
  must,
  OTHER_REALM,
  REALM,
  rehash,
  SEALED,
  SEALED_BASELINE,
  SEALED_EVIDENCE,
  SEALED_LESSON,
  SEALED_RECEIPT,
  SEALED_SYNTHETIC_RECEIPT,
  without,
} from './fixtures'

const refusal = (input: unknown, kind: Kind, realm = REALM): TeachError | null => {
  const result = parseRecord(input, realm, kind)

  return result.ok ? null : result.error
}

// Valid records

test('a sealed record of every kind parses in its Realm', () => {
  for (const kind of KINDS) {
    const result = parseRecord(SEALED[kind], REALM, kind)

    expect(result).toEqual({ ok: true, value: SEALED[kind] })
  }
})

test('a record of every kind still parses after a trip through JSON, as it would from disk', () => {
  for (const kind of KINDS) {
    const fromDisk: unknown = JSON.parse(JSON.stringify(SEALED[kind]))

    expect(parseRecord(fromDisk, REALM, kind)).toEqual({ ok: true, value: SEALED[kind] })
  }
})

test('seal adds a sha256 content hash and keeps every other field', () => {
  const sealed = must(seal(EVIDENCE))

  expect(sealed.hash).toMatch(HASH_PATTERN)
  expect(without(sealed, 'hash')).toEqual(EVIDENCE)
})

test('a synthetic receipt that is not qualified parses', () => {
  expect(parseRecord(SEALED_SYNTHETIC_RECEIPT, REALM, 'receipt').ok).toBe(true)
})

test('a model pin with an explicitly unknown digest parses', () => {
  const unknownDigest = must(seal<'profile'>({ ...BASELINE, model: { ...BASELINE.model, digest: null } }))

  expect(unknownDigest.model.digest).toBeNull()
})

test('a lesson text of exactly 2048 bytes parses', () => {
  expect(refusal(rehash({ ...SEALED_LESSON, text: 'a'.repeat(2048) }), 'lesson')).toBeNull()
  expect(refusal(rehash({ ...SEALED_LESSON, text: 'é'.repeat(1024) }), 'lesson')).toBeNull()
})

test('a receipt from another Realm parses in that Realm', () => {
  expect(refusal(MALFORMED.otherRealmReceipt, 'receipt', OTHER_REALM)).toBeNull()
})

// Malformed records, each with the error it must get

const REFUSED: [string, Kind, unknown, TeachError][] = [
  ['a lesson with version 3 is an unknown version', 'lesson', MALFORMED.lessonVersion3, { code: 'unknown_version', kind: 'lesson', found: 3 }],
  ['a receipt with version "1" (a string) is an unknown version', 'receipt', MALFORMED.receiptVersionString, { code: 'unknown_version', kind: 'receipt', found: '1' }],
  ['a profile with no version is an unknown version', 'profile', MALFORMED.profileNoVersion, { code: 'unknown_version', kind: 'profile', found: undefined }],

  ['evidence with no realm is missing its Realm', 'evidence', MALFORMED.evidenceNoRealm, { code: 'missing_realm' }],
  ['an experiment with realm "" is missing its Realm', 'experiment', MALFORMED.experimentBlankRealm, { code: 'missing_realm' }],
  ['a receipt with realm null is missing its Realm', 'receipt', MALFORMED.receiptNullRealm, { code: 'missing_realm' }],
  ['a lesson whose realm is only spaces is missing its Realm', 'lesson', MALFORMED.lessonSpacesRealm, { code: 'missing_realm' }],

  ['a receipt from other-abc123 read in queue-tea-a60ae6 is the wrong Realm', 'receipt', MALFORMED.otherRealmReceipt, { code: 'wrong_realm', found: OTHER_REALM }],
  ['a realm of "../x" is a malformed realm, never a path', 'lesson', MALFORMED.pathRealm, { code: 'invalid_field', field: 'realm' }],
  ['a realm that is a number is a malformed realm', 'lesson', MALFORMED.numberRealm, { code: 'invalid_field', field: 'realm' }],
  ['a record of kind "approval" is refused on its kind', 'lesson', MALFORMED.approvalKind, { code: 'invalid_field', field: 'kind' }],
  ['a lesson read as a profile is refused on its kind', 'profile', SEALED_LESSON, { code: 'invalid_field', field: 'kind' }],

  ['a profile with an extra key is refused on that key', 'profile', MALFORMED.profileExtraKey, { code: 'invalid_field', field: 'temperature' }],
  ['a profile with an extra model key is refused on its dotted path', 'profile', MALFORMED.profileExtraModelKey, { code: 'invalid_field', field: 'model.size' }],
  ['a profile with no model.digest key is refused on model.digest', 'profile', MALFORMED.profileNoDigest, { code: 'invalid_field', field: 'model.digest' }],
  ['a lesson with no hash is refused on hash', 'lesson', MALFORMED.lessonNoHash, { code: 'invalid_field', field: 'hash' }],
  ['a lesson whose hash is not 64 hex digits is refused on hash', 'lesson', MALFORMED.lessonBadHash, { code: 'invalid_field', field: 'hash' }],
  ['a lesson text of 2049 bytes is too long', 'lesson', MALFORMED.lessonText2049, { code: 'invalid_field', field: 'text' }],
  ['a lesson text of 1025 accented letters (2050 bytes) is too long', 'lesson', MALFORMED.lessonText1025Accents, { code: 'invalid_field', field: 'text' }],
  ['a lesson with no sources is refused on sources', 'lesson', MALFORMED.lessonNoSources, { code: 'invalid_field', field: 'sources' }],
  ['a lesson with 65 sources is over the list cap', 'lesson', MALFORMED.lesson65Sources, { code: 'invalid_field', field: 'sources' }],
  ['a lesson whose role is only spaces is refused on role', 'lesson', MALFORMED.lessonBlankRole, { code: 'invalid_field', field: 'role' }],
  ['a lesson id with capitals is refused on id', 'lesson', MALFORMED.lessonUpperCaseId, { code: 'invalid_field', field: 'id' }],
  ['a created time that is not UTC ISO is refused on created', 'lesson', MALFORMED.lessonLocalCreated, { code: 'invalid_field', field: 'created' }],
  ['a receipt with 1001 improved pairs is refused on pairs.improved', 'receipt', MALFORMED.receipt1001Pairs, { code: 'invalid_field', field: 'pairs.improved' }],
  ['an experiment with budget.calls 201 is over its cap', 'experiment', MALFORMED.experimentCalls201, { code: 'invalid_field', field: 'budget.calls' }],
  ['an experiment whose baseline is its candidate is refused on candidate', 'experiment', MALFORMED.experimentSameProfiles, { code: 'invalid_field', field: 'candidate' }],

  ['a synthetic receipt never qualifies', 'receipt', MALFORMED.syntheticQualified, { code: 'invalid_field', field: 'outcome' }],
  ['a qualified receipt with critical "unknown" is refused on critical', 'receipt', MALFORMED.qualifiedCriticalUnknown, { code: 'invalid_field', field: 'critical' }],
  ['an invalid receipt with no reason is refused on reason', 'receipt', MALFORMED.invalidNoReason, { code: 'invalid_field', field: 'reason' }],
  ['a contaminated receipt with no reason is refused on reason', 'receipt', MALFORMED.contaminatedNoReason, { code: 'invalid_field', field: 'reason' }],
  ['an inconclusive receipt with no reason is refused on reason', 'receipt', MALFORMED.inconclusiveNoReason, { code: 'invalid_field', field: 'reason' }],

  ['a policy with no target family is refused on target', 'policy', MALFORMED.policyNoTarget, { code: 'invalid_field', field: 'target' }],
  ['a policy whose target is not in order is refused, so one policy has one hash', 'policy', MALFORMED.policyUnsortedTarget, { code: 'invalid_field', field: 'target' }],
  ['a policy that names a family twice is refused on target', 'policy', MALFORMED.policyTwiceTarget, { code: 'invalid_field', field: 'target' }],
  ['a policy asking for one template is refused on minTemplates', 'policy', MALFORMED.policyOneTemplate, { code: 'invalid_field', field: 'minTemplates' }],
  ['a policy with a negative gain is refused on minGain', 'policy', MALFORMED.policyNegativeGain, { code: 'invalid_field', field: 'minGain' }],
  ['a policy allowing a loss over 100% is refused on maxFamilyLoss', 'policy', MALFORMED.policyLossOverOne, { code: 'invalid_field', field: 'maxFamilyLoss' }],
  ['a policy whose maxInvalid is text is refused on it', 'policy', MALFORMED.policyInvalidText, { code: 'invalid_field', field: 'maxInvalid' }],
  ['a policy with half a seed is refused on seed', 'policy', MALFORMED.policyHalfSeed, { code: 'invalid_field', field: 'seed' }],
  ['a policy with another method is refused on method', 'policy', MALFORMED.policyOtherMethod, { code: 'invalid_field', field: 'method' }],
  ['scores with no rows are refused on rows', 'scores', MALFORMED.scoresNoRows, { code: 'invalid_field', field: 'rows' }],
  ['scores that count one task twice are refused on rows', 'scores', MALFORMED.scoresSameTaskTwice, { code: 'invalid_field', field: 'rows' }],
  ['scores with 1001 rows are over the pair cap', 'scores', MALFORMED.scores1001Rows, { code: 'invalid_field', field: 'rows' }],
  ['scores carrying a protected answer are refused on rows', 'scores', MALFORMED.scoresWithAnswer, { code: 'invalid_field', field: 'rows' }],
  ['scores naming a task by its text are refused on rows', 'scores', MALFORMED.scoresTaskText, { code: 'invalid_field', field: 'rows' }],
  ['scores with a negative time are refused on rows', 'scores', MALFORMED.scoresNegativeTime, { code: 'invalid_field', field: 'rows' }],
  ['scores that name no receipt are refused on receipt', 'scores', MALFORMED.scoresNoReceipt, { code: 'invalid_field', field: 'receipt' }],

  ['an approval with nothing approved is refused', 'activation', MALFORMED.approvalOfNothing, { code: 'invalid_field', field: 'approved' }],
  ['an approval that undoes something is refused', 'activation', MALFORMED.approvalThatUndoes, { code: 'invalid_field', field: 'undoes' }],
  ['an approval of the profile already in use is refused', 'activation', MALFORMED.approvalToTheSame, { code: 'invalid_field', field: 'to' }],
  ['an approval with no scores is refused', 'activation', MALFORMED.approvalNoScores, { code: 'invalid_field', field: 'approved' }],
  ['an approval with a part it does not know is refused', 'activation', MALFORMED.approvalUnknownPart, { code: 'invalid_field', field: 'approved' }],
  ['a synthetic approval is refused', 'activation', MALFORMED.approvalSynthetic, { code: 'invalid_field', field: 'provenance' }],
  ['a first approval that follows another is refused', 'activation', MALFORMED.approvalFirstWithPrevious, { code: 'invalid_field', field: 'previous' }],
  ['a second approval that follows none is refused', 'activation', MALFORMED.approvalSecondWithout, { code: 'invalid_field', field: 'previous' }],
  ['an approval under an id that is not its role and number is refused', 'activation', MALFORMED.approvalOtherId, { code: 'invalid_field', field: 'id' }],
  ['a rollback that approves something is refused', 'activation', MALFORMED.rollbackThatApproves, { code: 'invalid_field', field: 'approved' }],
  ['a rollback that undoes nothing is refused', 'activation', MALFORMED.rollbackOfNothing, { code: 'invalid_field', field: 'undoes' }],

  ['a lesson edited after sealing no longer matches its hash', 'lesson', MALFORMED.lessonEditedAfterSealing, { code: 'hash_mismatch', found: SEALED_LESSON.hash }],
  ['a synthetic receipt relabelled "observed" no longer matches its hash', 'receipt', MALFORMED.syntheticRelabelledObserved, { code: 'hash_mismatch', found: SEALED_SYNTHETIC_RECEIPT.hash }],

  ['null is not a record', 'lesson', null, { code: 'invalid_field', field: '$' }],
  ['a string is not a record', 'lesson', JSON.stringify(SEALED_LESSON), { code: 'invalid_field', field: '$' }],
  ['a number is not a record', 'evidence', 42, { code: 'invalid_field', field: '$' }],
  ['an array is not a record', 'evidence', [SEALED_EVIDENCE], { code: 'invalid_field', field: '$' }],

  ['evidence whose text holds a lone surrogate is not JSON', 'evidence', MALFORMED.evidenceLoneSurrogate, { code: 'not_json', path: '$.text' }],
]

for (const [behaviour, kind, input, error] of REFUSED) {
  test(behaviour, () => {
    expect(parseRecord(input, REALM, kind)).toEqual({ ok: false, error })
  })
}

test('a "__proto__" key from JSON is refused as an extra key, not merged into the record', () => {
  const input: unknown = JSON.parse(`{"__proto__":{"state":"eligible"},${JSON.stringify(SEALED_LESSON).slice(1)}`)

  expect(refusal(input, 'lesson')).toEqual({ code: 'invalid_field', field: '__proto__' })
})

test('seal refuses what parse refuses', () => {
  expect(seal<'evidence'>({ ...EVIDENCE, realm: '' })).toEqual({ ok: false, error: { code: 'missing_realm' } })
  expect(seal<'evidence'>({ ...EVIDENCE, text: 'broken \uD800 text' })).toEqual({ ok: false, error: { code: 'not_json', path: '$.text' } })
})

// The order of the checks: the first fault found is the one reported

test('the kind is checked before the version', () => {
  expect(refusal({ ...MALFORMED.lessonVersion3, kind: 'approval' }, 'lesson')).toEqual({ code: 'invalid_field', field: 'kind' })
})

test('the version is checked before the Realm', () => {
  expect(refusal({ ...MALFORMED.lessonVersion3, realm: null }, 'lesson')?.code).toBe('unknown_version')
})

test('the Realm is checked before the fields', () => {
  expect(refusal({ ...MALFORMED.profileExtraKey, realm: OTHER_REALM }, 'profile')).toEqual({ code: 'wrong_realm', found: OTHER_REALM })
})

test('the fields are checked before the hash', () => {
  expect(refusal({ ...SEALED_BASELINE, temperature: 0.2 }, 'profile')).toEqual({ code: 'invalid_field', field: 'temperature' })
})

test('the cross-field rules are checked before the hash', () => {
  expect(refusal({ ...SEALED_RECEIPT, provenance: 'synthetic' }, 'receipt')).toEqual({ code: 'invalid_field', field: 'outcome' })
})
