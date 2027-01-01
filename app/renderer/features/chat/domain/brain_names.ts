import { CLOUD_BRAINS } from '../../../../shared/chat'
import type { Brain } from '../../../../shared/chat'

// "gpt-oss 20B" for gpt-oss:20b: how a model on this computer is named in words.
export const modelName = (model: string): string => {
  const at = model.lastIndexOf(':')
  const [name, tag] = at < 0 ? [model, ''] : [model.slice(0, at), model.slice(at + 1)]

  return tag === '' || tag === 'latest' ? name : `${name} ${tag.replace(/^(\d+(?:\.\d+)?)b\b/i, '$1B')}`
}
export const brainName = (brain: Brain): string => (brain.kind === 'local' ? modelName(brain.model) : CLOUD_BRAINS[brain.kind])
