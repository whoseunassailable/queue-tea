import type { ChatHelper } from '../../../../../shared/chat'
import { Dialog } from '../../../../core/widgets/dialog'
import { t } from '../../../../l10n/en'
import { CHAT_NAMES } from '../../../chat/domain/chat_people'
import { HELPERS } from '../../../guild/domain/helpers'
import { jobIdOf } from '../../domain/helper_state'

// What a helper is for, from its own file where it has one, and how it is
// called from Claude Code.
export const AboutDialog = ({ helper, onCopy, onClose }: { helper: ChatHelper; onCopy: (text: string) => void; onClose: () => void }) => {
  const name = CHAT_NAMES[helper]
  const known = HELPERS.find(one => one.id === jobIdOf(helper))

  return (
    <Dialog title={t.realm.about(name)} onCancel={onClose} onSubmit={onClose}>
      <div class="rw-about">
        {known === undefined ? (
          <p>{helper === 'tea-ch' ? t.realm.aboutTeach : t.realm.aboutBrew}</p>
        ) : (
          <>
            <p class="card-note">{known.role}</p>
            <p>{known.summary}</p>
            {known.skills.length > 0 && (
              <p>
                <b>{t.guild.skills}</b> · {known.skills.join(', ')}
              </p>
            )}
            <p>{t.realm.aboutCall}</p>
            <p class="rw-mention">
              <code>{known.mention}</code>
              <button type="button" class="chip-btn" aria-label={t.guild.copy(name)} onClick={() => onCopy(known.mention)}>
                {t.realm.copy}
              </button>
            </p>
            <p class="card-note">{t.guild.where}</p>
          </>
        )}
      </div>
      <div class="sheet-actions">
        <button type="submit" class="btn primary">
          {t.realm.close}
        </button>
      </div>
    </Dialog>
  )
}
