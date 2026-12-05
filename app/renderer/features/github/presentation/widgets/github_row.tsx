import type { EngineApi, GithubView } from '../../../../../shared/engine_api'
import { t } from '../../../../l10n/en'
import type { Load } from '../../../workspace/state_management/workspace_store'
import { useGithub } from '../state_management/use_github'

// What gh holds, in one line under the row. While it's read, or when it
// can't be, the line says only what Connect GitHub does with an account.
const lineOf = (accounts: Load<GithubView>): string => {
  if (accounts.status !== 'ready') return t.github.rowNone
  if (accounts.data.kind === 'missing') return t.github.rowMissing
  const logins = accounts.data.accounts.map(account => account.login)

  return logins.length === 0 ? t.github.rowNone : t.github.rowSome(logins)
}

type RowProps = { engine: EngineApi; realm: string; account: string | null; onConnect: () => void }

// The realm's GitHub account in Settings: the same Connect GitHub as the
// HUD's chip, opening the same sheet. The accounts gh keeps are listed under
// it; signing one in happens in the sheet.
export const GithubRow = ({ engine, realm, account, onConnect }: RowProps) => {
  const github = useGithub(engine)

  return (
    <div class="set-row">
      <span>
        {t.github.rowName} · {account === null ? t.github.notConnected : <span class="mono">{t.github.chip(account)}</span>}
      </span>
      <button type="button" class="chip-btn" aria-label={account === null ? t.github.connectFor(realm) : t.github.changeFor(realm)} onClick={onConnect}>
        {account === null ? t.github.connect : t.settings.change}
      </button>
      <span class="sub">{lineOf(github.accounts)}</span>
    </div>
  )
}
