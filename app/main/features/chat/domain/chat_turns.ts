import { CHAT_HELPERS } from '../../../../shared/chat'
import type { ChatAction, ChatCard, ChatHelper, ChatMessage } from '../../../../shared/chat'

// Short replies, and what they are about. Only the whole message counts: a yes
// with more behind it is for a mind to read.

const bare = (typed: string): string => typed.trim().replaceAll('’', "'").replace(/[.!]+$/, '').replace(/\s*,\s*/g, ' ').replace(/\s+/g, ' ').toLowerCase()
const YES = new Set(['yes', 'yes please', 'yep', 'yeah', 'yup', 'ok', 'okay', 'sure', 'do it', 'yes do it', 'ok do it', 'okay do it', 'go ahead', 'yes go ahead', 'sounds good', 'please do'])
const NO = new Set(['no', 'nope', 'no thanks', 'no thank you', 'not now', "don't", 'do not', 'cancel', 'cancel it', 'never mind', 'leave it'])
const STOP = new Set(['stop', 'stop it', 'stop now', 'stop working', 'stop that'])

export const yesOrNo = (typed: string): 'yes' | 'no' | null => (YES.has(bare(typed)) ? 'yes' : NO.has(bare(typed)) ? 'no' : null)
export const isStop = (typed: string): boolean => STOP.has(bare(typed).replace(/^please /, ''))

export const helpersNamed = (typed: string): ChatHelper[] => {
  const found = CHAT_HELPERS.flatMap(id => {
    const at = new RegExp(`(?<![\\p{L}\\p{N}_@.-])@${id.replaceAll('-', '[- ]?')}(?![\\p{L}\\p{N}_-])`, 'iu').exec(typed)?.index

    return at === undefined ? [] : [{ id, at }]
  })

  return found.sort((a, b) => a.at - b.at).map(({ id }) => id)
}

// What a yes could mean: the cards at the very end of the talk. Words that came
// after a card may have asked something else.
export const waitingCards = (messages: readonly ChatMessage[]): ChatCard[] => messages.slice(messages.findLastIndex(message => message.card === undefined) + 1).flatMap(({ card }) => (card?.state === 'waiting' ? [card] : []))

// What a card is about, so a newer one for it can take its place.
const aboutOf = (action: ChatAction): string[] => {
  switch (action.kind) {
    case 'start': case 'putBack': return action.questIds.map(id => `${action.kind} ${id}`)
    case 'priority': case 'edit': case 'tell': return [`${action.kind} ${action.questId}`]
    case 'add': return [`add ${action.title.toLowerCase()}`]
    case 'addMany': return action.quests.map(quest => `add ${quest.title.toLowerCase()}`)
    case 'send': return [`send ${action.helper}`]
    case 'remember': return [`remember ${action.text.toLowerCase()}`]
  }
}

export const replacedBy = (messages: readonly ChatMessage[], action: ChatAction): string[] => {
  const about = new Set(aboutOf(action))

  return messages.flatMap(({ card }) => (card?.state === 'waiting' && aboutOf(card.action).some(one => about.has(one)) ? [card.id] : []))
}

// The words for what each card does, as somebody says them.
const DOES: Record<ChatAction['kind'], string> = { start: 'start|run|begin', putBack: 'pause|put back', priority: 'change|set', add: 'add|create', addMany: 'add|create', edit: 'update', tell: 'send|tell', remember: 'remember|keep', send: 'send' }

// "ok start that one" under a card that starts something is a yes to it.
export const meansCard = (typed: string, card: ChatCard): boolean => new RegExp(`^(?:(?:ok|okay|yes|yeah|yep|sure|please|then) )*(?:${DOES[card.action.kind]}) (?:it|that|this|that one|this one|them|those|these|both|all|all of them)(?: back)?(?: please| now| then)*$`).test(bare(typed))

// A question for an opinion or a fact, where nothing was asked to be done.
export const onlyAsks = (typed: string): boolean => {
  const sentences = typed.split(/(?<=[.!?])\s+|\n+/).map(bare).filter(one => one !== '')
  const isQuestion = (one: string): boolean => !/^(why don't|how about|what about|what if|why not|what a)\b/.test(one) && /^(?:and |but |so |ok |hey |hi )*(what|which|whose|should|why|how|when|where|who|is|are|am|was|were|does|did|has|have|will)\b/.test(one)

  return sentences.length > 0 && sentences.every(isQuestion) && (typed.includes('?') || /^(which|should|whose)\b/.test(sentences[0] ?? ''))
}

const SMALL = /^(?:(?:thanks|thank you|thx|ty|cheers|cool|coolz|great|nice|perfect|awesome|good|lovely|wow|ok|okay|hi|hey|hello|there|a lot|so much|very much|job|one|morning|evening|night|bye) ?)+$/
export const isSmallTalk = (typed: string): boolean => SMALL.test(bare(typed))

// "what does mocha think" is for Mocha: no need to have it passed on.
export const opinionOf = (typed: string): ChatHelper | null => {
  const words = bare(typed).replace(/[?,]+/g, ' ').replace(/\s+/g, ' ').trim()
  const name = /\bwhat (?:does|would) (?:@)?([\w -]+?) (?:think|say|suggest|advise)\b/.exec(words)?.[1] ?? /\bwhat do you think (?:@)?([\w -]+)$/.exec(words)?.[1]
  if (name === undefined) return null
  const wanted = name.replaceAll(' ', '-')

  return CHAT_HELPERS.find(id => id === wanted || (id === 'mocha-mockup' && wanted === 'mocha')) ?? null
}

// Whether another helper's view is wanted at all.
export const wantsView = (typed: string): boolean => /\b(?:view|opinion|think|thinks|say|says|advice|ask|second|others?|else|someone|somebody|team|helpers?|designer|tester|mocha|tea-\w+|chai\S*)\b/i.test(typed)
