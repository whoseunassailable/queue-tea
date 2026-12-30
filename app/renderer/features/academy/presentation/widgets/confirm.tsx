import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'

import { Dialog } from '../../../../core/widgets/dialog'
import { Field } from '../../../../core/widgets/field'
import { t } from '../../../../l10n/en'

type Props = { title: string; doLabel: string; isBusy: boolean; problem: string | null; onDo: () => void; onCancel: () => void; children: ComponentChildren }

const Foot = ({ doLabel, isBusy, problem, onCancel }: Pick<Props, 'doLabel' | 'isBusy' | 'problem' | 'onCancel'>) => (
  <>
    {problem !== null && (
      <p class="field-error" role="alert">
        {problem}
      </p>
    )}
    <div class="sheet-actions">
      <button type="button" class="btn" onClick={onCancel}>
        {t.academy.cancel}
      </button>
      <button type="submit" class="btn primary">
        {isBusy ? t.academy.working : doLabel}
      </button>
    </div>
  </>
)

// A question before something changes. Cancel comes first, so it opens with the focus there.
export const Confirm = ({ title, onDo, children, ...foot }: Props) => (
  <Dialog title={title} onCancel={foot.onCancel} onSubmit={onDo}>
    {children}
    <Foot {...foot} />
  </Dialog>
)

const WHY_MAX = 500

// Why the comparison runs again, which is kept with the new attempt.
export const WhyDialog = ({ onRun, ...foot }: Pick<Props, 'isBusy' | 'problem' | 'onCancel'> & { onRun: (why: string) => void }) => {
  const [why, setWhy] = useState('')
  const [isTouched, setTouched] = useState(false)
  const error = why.trim() === '' ? t.academy.whyRequired : why.trim().length > WHY_MAX ? t.academy.whyLong : undefined

  return (
    <Dialog
      title={t.academy.whyTitle}
      onCancel={foot.onCancel}
      onSubmit={() => {
        setTouched(true)
        if (error === undefined) onRun(why.trim())
      }}
    >
      <p>{t.academy.whyLine2}</p>
      <Field label={t.academy.why} value={why} error={isTouched ? error : undefined} isRequired isLong onInput={setWhy} onBlur={() => setTouched(why !== '')} />
      <Foot doLabel={t.academy.run} {...foot} />
    </Dialog>
  )
}
