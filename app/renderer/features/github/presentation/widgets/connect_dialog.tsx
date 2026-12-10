import { useEffect, useRef, useState } from 'preact/hooks'

import type { EngineApi } from '../../../../../shared/engine_api'
import { Dialog } from '../../../../core/widgets/dialog'
import { t } from '../../../../l10n/en'
import { hasAccounts, isGone, needsAnswer, NO_ACCOUNT, pickedOf } from '../../domain/choice'
import { useGithub } from '../state_management/use_github'
import { GithubPicker } from './github_picker'

type ConnectProps = { engine: EngineApi; realm: string; connected: string | null; onSave: (login: string | null) => void; onCopy: (text: string) => void; onClose: () => void }

// Which account a realm belongs to, kept with the app's settings. The one
// place to connect GitHub: the HUD's chip and Settings' realm row open it, and
// signing a new account in to gh happens inside it.
export const ConnectDialog = ({ engine, realm, connected, onSave, onCopy, onClose }: ConnectProps) => {
  const [choice, setChoice] = useState(connected)
  const [isTouched, setTouched] = useState(false)
  const github = useGithub(engine, setChoice)
  const picked = pickedOf(github.accounts, choice)
  // gh's accounts arrive after the sheet opens, when Cancel is all there is
  // to focus. Once they're in, focus moves on to the choice (the ticked
  // account, else the first, or Sign in to GitHub… with none), unless the
  // person has moved it since.
  const cancel = useRef<HTMLButtonElement>(null)
  const hasLeftCancel = useRef(false)
  useEffect(() => {
    const button = cancel.current
    if (github.accounts.status !== 'ready' || hasLeftCancel.current || button === null || document.activeElement !== button) return
    const form = button.form
    const choiceIn = form?.querySelector<HTMLElement>('input[type="radio"]:checked') ?? form?.querySelector<HTMLElement>('input[type="radio"]') ?? form?.querySelector<HTMLElement>('.gh-add')
    hasLeftCancel.current = true
    choiceIn?.focus()
  }, [github.accounts.status])

  const submit = () => {
    setTouched(true)
    if (needsAnswer(github.accounts, picked) || github.isSigningIn) return
    if (hasAccounts(github.accounts)) onSave(picked === NO_ACCOUNT ? null : picked)
    onClose()
  }

  return (
    <Dialog title={t.github.title(realm)} onCancel={onClose} onSubmit={submit}>
      <p class="form-line">{t.github.line(realm)}</p>
      {connected !== null && isGone(github.accounts, connected) && <p class="form-banner">{t.github.gone(connected)}</p>}
      <GithubPicker github={github} picked={picked} error={isTouched && needsAnswer(github.accounts, picked) ? t.github.pickOne : undefined} isSignInMain onPick={setChoice} onCopy={onCopy} />
      <p class="card-note">{t.github.note}</p>
      <div class="sheet-actions">
        <button type="button" class="btn" ref={cancel} onBlur={() => (hasLeftCancel.current = true)} onClick={onClose}>
          {t.actions.cancel}
        </button>
        {hasAccounts(github.accounts) && (
          <button type="submit" class="btn primary">
            {t.github.save}
          </button>
        )}
      </div>
    </Dialog>
  )
}
