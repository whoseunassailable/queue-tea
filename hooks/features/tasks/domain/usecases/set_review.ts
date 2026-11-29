import type { HelperVerdict, Task } from '../../../../../types'
import { withVerdicts } from '../../../../shared/records/domain/services/helper_reports'
import type { Deps } from './deps'

// Marks the current task as waiting for Rohan's answer, or clears the mark.
// Claude's verdicts on the helpers' recommendations, when it gave them, are
// saved in the same write.
export const setReviewUseCase = (d: Pick<Deps, 'records'>, taskId: string, review: Task['review'], verdicts: readonly HelperVerdict[] = []) =>
  d.records.update(r => ({
    ...r,
    tasks: r.tasks.map(t => {
      if (t.id !== taskId) return t
      const reports = verdicts.length === 0 ? t.helperReports : withVerdicts(t.helperReports, verdicts)

      return { ...t, review, ...(reports === undefined ? {} : { helperReports: reports }) }
    }),
  }))
