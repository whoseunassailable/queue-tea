import { PROTECTED_EVALUATORS } from '../constants/limits'
import type { Experiment, Receipt } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord } from './parse'

// Reads an untrusted reply from the evaluator at origin as the receipt for
// this experiment, in the state Tea-ch holds it in. A reply from an evaluator
// the experiment didn't pin, a receipt that names another run or relabels a
// synthetic one, and a qualified receipt from an unprotected evaluator or for
// a run that didn't finish are all refused.
export const readReceipt = (reply: unknown, experiment: Experiment, origin: string): Result<Receipt> => {
  if (origin !== experiment.evaluator.origin) return fail({ code: 'invalid_field', field: 'evaluator.origin' })
  const parsed = parseRecord(reply, experiment.realm, 'receipt')
  if (!parsed.ok) return parsed
  const receipt = parsed.value
  if (receipt.experiment !== experiment.id) return fail({ code: 'invalid_field', field: 'experiment' })
  if (receipt.manifest !== experiment.hash) return fail({ code: 'invalid_field', field: 'manifest' })
  if (experiment.provenance === 'synthetic' && receipt.provenance !== 'synthetic') {
    return fail({ code: 'invalid_field', field: 'provenance' })
  }
  if (receipt.outcome === 'qualified' && (experiment.state !== 'finished' || !PROTECTED_EVALUATORS.includes(origin))) {
    return fail({ code: 'invalid_field', field: 'outcome' })
  }

  return parsed
}
