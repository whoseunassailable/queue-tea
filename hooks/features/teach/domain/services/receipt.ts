import { PROTECTED_EVALUATORS } from '../constants/limits'
import type { Experiment, Receipt, Scores } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord } from './parse'

// Reads an untrusted reply as the receipt of this experiment. A receipt that
// names another run or relabels a synthetic one is refused. Whether a
// qualified one counts is the caller's to check.
export const receiptOf = (reply: unknown, experiment: Experiment): Result<Receipt> => {
  const parsed = parseRecord(reply, experiment.realm, 'receipt')

  return parsed.ok ? ofRun(parsed.value, experiment) : parsed
}

const ofRun = <R extends Receipt | Scores>(record: R, experiment: Experiment): Result<R> => {
  if (record.experiment !== experiment.id) return fail({ code: 'invalid_field', field: 'experiment' })
  if (record.manifest !== experiment.hash) return fail({ code: 'invalid_field', field: 'manifest' })
  if (experiment.provenance === 'synthetic' && record.provenance !== 'synthetic') {
    return fail({ code: 'invalid_field', field: 'provenance' })
  }

  return { ok: true, value: record }
}

// Reads an untrusted reply from the evaluator at origin as the receipt for
// this experiment, in the state Tea-ch holds it in. Besides what receiptOf
// refuses, a reply from an evaluator the experiment didn't pin, and a
// qualified receipt from an unprotected evaluator or for a run that didn't
// finish, are refused.
export const readReceipt = (reply: unknown, experiment: Experiment, origin: string): Result<Receipt> => {
  if (origin !== experiment.evaluator.origin) return fail({ code: 'invalid_field', field: 'evaluator.origin' })
  const read = receiptOf(reply, experiment)
  if (!read.ok) return read
  if (read.value.outcome === 'qualified' && (experiment.state !== 'finished' || !PROTECTED_EVALUATORS.includes(origin))) {
    return fail({ code: 'invalid_field', field: 'outcome' })
  }

  return read
}

// Reads an untrusted reply as the rows behind this receipt.
export const readScores = (reply: unknown, experiment: Experiment, receipt: Receipt): Result<Scores> => {
  const parsed = parseRecord(reply, experiment.realm, 'scores')
  if (!parsed.ok) return parsed
  const read = ofRun(parsed.value, experiment)
  if (!read.ok) return read

  return read.value.receipt === receipt.hash ? read : fail({ code: 'invalid_field', field: 'receipt' })
}
