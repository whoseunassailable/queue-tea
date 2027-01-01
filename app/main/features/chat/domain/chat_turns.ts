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
    case 'plan': return [`plan ${action.title.toLowerCase()}`, ...action.steps.map(step => `add ${step.title.toLowerCase()}`)]
    case 'note': return [`note ${action.title.toLowerCase()}`]
    case 'noteAdd': return [`note ${action.noteId} ${action.text}`]
    case 'event': return [`event ${action.event.title.toLowerCase()}`]
    case 'remember': return [`remember ${action.text.toLowerCase()}`]
  }
}

export const replacedBy = (messages: readonly ChatMessage[], action: ChatAction): string[] => {
  const about = new Set(aboutOf(action))

  return messages.flatMap(({ card }) => (card?.state === 'waiting' && aboutOf(card.action).some(one => about.has(one)) ? [card.id] : []))
}

// The words for what each card does, as somebody says them.
const DOES: Record<ChatAction['kind'], string> = { start: 'start|run|begin', putBack: 'pause|put back', priority: 'change|set', add: 'add|create', addMany: 'add|create', edit: 'update', tell: 'send|tell', remember: 'remember|keep', send: 'send', plan: 'add|create|file', note: 'save|write|add|create|keep', noteAdd: 'save|add|write', event: 'add|create|save|schedule' }

// "ok start that one" under a card that starts something is a yes to it.
export const meansCard = (typed: string, card: ChatCard): boolean => new RegExp(`^(?:(?:ok|okay|yes|yeah|yep|sure|please|then) )*(?:${DOES[card.action.kind]}) (?:it|that|this|that one|this one|them|those|these|both|all|all of them)(?: back)?(?: please| now| then)*$`).test(bare(typed))

// How things stand with them, said beside a question.
const ABOUT_ME = /^(?:(?:and|but|so|also) )*i(?:'m| am| feel| only have| have| only got| got|'ve got)\b/
// What comes next, in their words.
export const asksWhatNext = (typed: string): boolean => /\b(?:what(?:'s| is|s)?|which|anything|something)\b.{0,20}\bworth (?:doing|starting|picking|working|tackling)\b|\bwhat(?:'s| is|s)? (?:should|could|can|shall|do|would)? ?(?:i|we|you) (?:\w+ )?(?:work|do|start|begin|tackle|pick)\b|\bwhat(?:'s| is|s) (?:next|first)\b|\bwhich (?:quest|one|task)?.{0,20}\bfirst\b|\bwhere (?:do|should) i (?:start|begin)\b|\bi(?:'|’)?(?:m| am| feel)\b.{0,20}\b(?:stuck|lost|overwhelmed|swamped)\b|\btoo much\b.{0,20}(?:today|right now|at once|$)/i.test(typed)

// What is behind them, in their words.
export const asksWhatWasDone = (typed: string): boolean => /\b(?:what|which)\b.{0,30}\b(?:did|have|has|was|were|got)\b.{0,20}\b(?:finish(?:ed)?|complet(?:e|ed)|get done|got done|done|closed?)\b/i.test(typed) && !/\b(?:to be|be|not|isn'?t) (?:done|finished)\b/i.test(typed)

// Not that one: they want another to choose from, and nothing started.
export const asksAnother = (typed: string): boolean =>
  /^(?:(?:nah|no|nope|hm+|mm+|not (?:that|this)(?: one)?|got|anything|something|what|is there|give me|maybe|please|sth)[\s,]+)*(?:easier|else|smaller|shorter|quicker|simpler|lighter|another(?: one)?|different|a different one)(?: please| then| instead)?\W*$/i.test(typed.trim())

// Somebody is to be sent, also when it is put as a question.
const HELPER = '(?:some(?:one|body)|any(?:one|body)|one of (?:you|them)|a helper|(?:@)?(?:tea-\\w+|mocha(?: mockup)?|chai-pter|commit chai-n))'
const HELPER_DOES = '(?:look|take a look|have a look|check|review|test|write|fix|mend|build|draw|design|go over|go through|find out|do|make|update|document)'
const WANTS_HELPER = new RegExp(`\\b(?:(?:can|could|would|will) ${HELPER}|(?:get|have|ask|send|let) ${HELPER}(?: to)?) (?:please )?${HELPER_DOES}\\b`, 'i')
export const wantsHelper = (typed: string): boolean => WANTS_HELPER.test(typed)

// “what is a saga” needs no question mark, unless something is to be done too.
const WHAT_IT_IS = /^what(?:'s| is| are| does| do| did) (?:a|an|the)\b(?!.*\b(?:add|put|write|make|fix|start|note|plan|change)\b)/

// A question for an opinion or a fact, where nothing was asked to be done.
export const onlyAsks = (typed: string): boolean => {
  if (wantsHelper(typed)) return false
  if (asksAnother(typed)) return true
  const sentences = typed.split(/(?<=[.!?])\s+|\n+/).map(bare).filter(one => one !== '')
  const isQuestion = (one: string): boolean => !/^(why don'?t (?!(?:we|i|you|they) (?:have|use|see|get)\b)|how about|what about|what if|why not|what a)\b/.test(one) && /^(?:and |but |so |ok |hey |hi )*(what|which|whose|should|why|how|when|where|who|is|are|am|was|were|does|did|has|have|will|do (?:we|i|they|you (?:know|think|remember|have|see)))\b/.test(one)

  const asks = sentences.filter(one => !ABOUT_ME.test(one))

  return asks.length > 0 && asks.every(isQuestion) && (typed.includes('?') || /^(which|should|whose|why|who|where (?:is|are|do|does|did|was|were))\b/.test(asks[0] ?? '') || WHAT_IT_IS.test(asks[0] ?? ''))
}

// A question, or something to build: what the code says belongs to the answer.
// A wish about the board or the notes only gets lost in it.
export const wantsCode = (typed: string): boolean =>
  typed.includes('?') || /^\W*(?:(?:and|but|so|ok|okay|hey|hi|then)\b[\s,]*)*(?:wh[aeoiy]|how|is|are|was|does|do we|did|has|have we|explain|show|tell|describe|find|look|check|compare|review|summar)/i.test(typed) || /\b(?:plan|split|break)\b.*\b(?:it|this|that|out|down|up|into|how)\b|\b(?:build|implement|refactor)\b/i.test(typed)

const SMALL = /^(?:(?:lol|haha+|hehe|lmao|got it|sweet|alright|thanks|thank you|thx|ty|cheers|cool|coolz|great|nice|perfect|awesome|good|lovely|wow|ok|okay|hi|hey|hello|there|a lot|so much|very much|job|one|morning|evening|night|bye) ?)+$/
const GREETING = /^(?:(?:hi|hey|hello|yo|good morning|good evening|morning)[\s,!.]*)*(?:how(?:'s| is|s) it going|how are (?:you|things)|what'?s up|good morning|good evening|good night)(?: today| there)?\s*\??$/
export const isSmallTalk = (typed: string): boolean => SMALL.test(bare(typed)) || GREETING.test(bare(typed))

// A step of the plan on its card, and no quest, note or day.
export const speaksOfPlan = (typed: string): boolean => /\b(?:steps?|plan)\b/i.test(typed) && !/\b(?:quests?|notes?|calendar|remember)\b/i.test(typed)

// What only the person does, however it is asked.
const THEIRS = /^(?:please |now |then |can you |could you |run |do |git )*(?:merge|commit|push|delete|remove|rebase)\b(?! (?:message|conflict))/i
export const isTheirs = (asked: string): boolean => THEIRS.test(asked.trim())

// What kind of thing is asked for, where small models take the wrong turn.
const WANTS_PLAN = /\b(?:plan (?:it|this|that|out|how|for|the|a|an|my|our)|(?:a|the|into a|make a) plan\b|break\b.{0,40}\b(?:down|up|into)|split\b|(?:in|into|down into) (?:small(?:er)? )?steps)\b/i
const SAYS_ORDER = /\b(?:(?:can|should|has to|must|will|needs? to|ought to) wait (?:until|till|for)|waits? (?:for|until|till)|(?:only|not) .{0,60}\b(?:once|after|until|till|when)\b|comes? (?:after|before)|(?:after|once|until) .{1,60} (?:is|are) (?:done|finished|over|ready))\b/i
const WRITES_DOWN = /^\W*(?:please )?(?:note|make a note|write|jot|remember|put|add)\b/i
// A day and an hour: something for the calendar.
const DAY = /\b(?:today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}(?:st|nd|rd|th)|\d{4}-\d\d-\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2})\b/i
const HOUR = /\b(?:\d{1,2}[:.]\d{2}|\d{1,2} ?(?:am|pm|o'?clock)|at (?:\d{1,2}|noon|midnight))\b/i
// Something that is to stand in the calendar, whether or not a day was named.
const INTO_CALENDAR = /\b(?:put|add|stick|write|save|note|place|enter|drop|get)\b.{1,60}\b(?:in|into|on|to) (?:the|my|our) calendar\b(?! (?:page|view|screen|tab|code))/i
export type AskKind = 'theirs' | 'helper' | 'plan' | 'order' | 'day' | 'wish'
export const askOf = (typed: string): AskKind | null => {
  if (isSmallTalk(typed)) return null
  if (isTheirs(typed)) return 'theirs'
  if (wantsHelper(typed)) return 'helper'
  if (WANTS_PLAN.test(typed) && !/^\W*(?:what|when|where|who|why|which|is|are|did|does)\b/i.test(typed)) return 'plan'
  if (onlyAsks(typed) || asksWhatNext(typed)) return null
  if (INTO_CALENDAR.test(typed)) return 'day'
  if (DAY.test(typed) && HOUR.test(typed) && !/^\W*(?:please )?(?:note|make a note|write|jot)\b/i.test(typed)) return 'day'
  if (wantsCode(typed)) return null

  return SAYS_ORDER.test(typed) && !WRITES_DOWN.test(typed) ? 'order' : 'wish'
}

// Words too few to say what they are about, with the start of what they go on
// from: "why not shorter?"
const FEW_WORDS = 4
// Some more, where a word stands for what was said.
const STANDS_FOR = /\b(?:that|this|it|them|those|these)\b(?! (?:\w+ )?(?:quest|note|file|page))/i
const POINTING_WORDS = 8
const ABOUT_CHARS = 300
export const goesOnFrom = (typed: string, last: string): string | null => {
  const said = last.replace(/\s+/g, ' ').trim()
  if (said === '' || bare(typed).split(' ').length > (STANDS_FOR.test(typed) ? POINTING_WORDS : FEW_WORDS)) return null

  return said.length > ABOUT_CHARS ? `${said.slice(0, ABOUT_CHARS)}…` : said
}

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
