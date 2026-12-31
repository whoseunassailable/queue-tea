import type { ChatHelper } from '../../../../shared/chat'
import { CHAT_HELPERS } from '../../../../shared/chat'

// The helpers as the chat names them.
export const CHAT_NAMES: Record<ChatHelper, string> = {
  brewquest: 'BrewQuest',
  'tea-ch': 'Tea-ch',
  'tea-cide': 'Tea-cide',
  'tea-dd': 'Tea-DD',
  'tea-concile': 'Tea-Concile',
  'mocha-mockup': 'Mocha Mockup',
  'chai-pter': 'Chai-pter',
  'commit-chai-n': 'Commit Chai-n',
}
export const PEOPLE = CHAT_HELPERS.map(id => ({ id, name: CHAT_NAMES[id] }))
