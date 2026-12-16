import type { Experiment, Receipt } from '../entities/records'
import { fail, type Result } from '../entities/teach_error'
import { parseRecord } from './parse'

// Reads an evaluator's untrusted reply as the receipt for this experiment, in
// the state Tea-ch holds it in. A receipt that names another run, relabels a
// synthetic run, or qualifies a run that didn't finish is refused.
export const readReceipt = (reply: unknown, experiment: Experiment): Result<Receipt> => {
  const parsed = parseRecord(reply, experiment.realm, 'receipt')
  if (!parsed.ok) return parsed
  const receipt = parsed.value
  if (receipt.experiment !== experiment.id) return fail({ code: 'invalid_field', field: 'experiment' })
  if (receipt.manifest !== experiment.hash) return fail({ code: 'invalid_field', field: 'manifest' })
  if (experiment.provenance === 'synthetic' && receipt.provenance !== 'synthetic') {
    return fail({ code: 'invalid_field', field: 'provenance' })
  }
  if (receipt.outcome === 'qualified' && experiment.state !== 'finished') return fail({ code: 'invalid_field', field: 'outcome' })

  return parsed
}
