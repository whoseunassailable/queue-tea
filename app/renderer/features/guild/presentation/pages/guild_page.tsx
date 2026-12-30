import type { EngineApi } from '../../../../../shared/engine_api'
import { PageHeader } from '../../../../core/widgets/page_header'
import { Failed } from '../../../../core/widgets/states'
import { t } from '../../../../l10n/en'
import { TeachCard } from '../../../academy/presentation/widgets/teach_card'
import { HELPERS } from '../../domain/helpers'
import { useHelperJobs } from '../state_management/helper_jobs'
import { HelperCard } from '../widgets/helper_card'
import type { GuildRealm } from '../widgets/helper_card'

// The helpers, each ready for an order in the realm picked in the sidebar.
export const GuildPage = ({ engine, realm, onCopy }: { engine: EngineApi; realm: GuildRealm | null; onCopy: (text: string) => void }) => {
  const { read, jobOf, send, retry, stop } = useHelperJobs(engine)

  return (
    <main class="page">
      <PageHeader title={t.guild.title} meta={t.guild.meta(HELPERS.length + 1, realm?.name ?? null)} lede={t.guild.lede} />
      {/* How helpers work, folded just under the header so it's found before the party. */}
      <details class="page-more panel">
        <summary>{t.guild.more}</summary>
        <p>{t.guild.line}</p>
        <p>{t.guild.where}</p>
        <p>{realm === null ? t.guild.pickRealm : t.guild.worksIn(realm.name)}</p>
      </details>
      {read.load.status === 'failed' && <Failed message={read.load.message} onRetry={read.retry} />}
      <div class="party">
        {HELPERS.map(helper => (
          <HelperCard
            key={helper.id}
            helper={helper}
            job={jobOf(helper.id)}
            isChecking={read.load.status === 'loading'}
            realm={realm}
            onSend={(key, order) => send(key, helper.id, order)}
            onStop={() => stop(helper.id)}
            onRetry={retry}
            onCopy={onCopy}
          />
        ))}
        <TeachCard engine={engine} realm={realm} />
      </div>
    </main>
  )
}
