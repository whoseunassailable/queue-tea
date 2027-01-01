// A model on this computer sometimes says that something happened when only a
// card was shown, or nothing at all. Nothing happens without a press, so such
// words are never let through.

const DID = '(?:queued|added|started|updated|changed|set|sent|paused|put|moved|created|edited|renamed|removed|remembered|saved|scheduled|placed|asked|assigned|handed|told)'
const CLAIMS = [
  /✅/u,
  new RegExp(`\\bI(?:['’]ve| have)?(?: just| now| already)? ${DID}\\b`, 'iu'),
  new RegExp(`\\b(?:has|have) (?:now |just |already )?been ${DID}\\b`, 'iu'),
  new RegExp(`\\b(?:is|are) (?:now|already) (?:${DID}|running)\\b`, 'iu'),
  /^(?:all )?done\b\s*(?:[!.:–—-]|$)/iu,
]

export const claimsDone = (text: string): boolean => CLAIMS.some(one => one.test(text.trim()))

// Beside a card, which waits, more than that is untrue. The card names its own
// button, and a model guesses what it is called.
const CARD_CLAIMS = [/\b(?:click|press|hit|tap)\b/iu, /^(?:done|got it)\b/iu, /\b(?:is|are|['’]s|['’]re)(?: now| already| back)* (?:added|queued|paused|started|running|scheduled|in the (?:backlog|queue)|back\b)/iu, /\bqueued for you\b/iu, /(?:^|\s)it['’]s (?:added|queued|paused|started|running)\b/iu]
export const claimsCard = (text: string): boolean => claimsDone(text) || CARD_CLAIMS.some(one => one.test(text))


// While a card waits, words that build on it as if it had been pressed.
const BUILDS = [
  new RegExp(`\\bI(?:['’]ve| have)(?: just| now| already)? ${DID}\\b`, 'iu'),
  new RegExp(`\\bnow that (?:it|that|this|they|the [^.,;\\n]{1,80}?)(?:['’](?:s|re|ve)| is| are| has| have)(?: now| been)* (?:${DID}|running)\\b`, 'iu'),
  new RegExp(`(?:\\b(?:is|are)|['’](?:s|re)) (?:now ${DID}|${DID} now)\\b`, 'iu'),
]

export const buildsOnIt = (text: string): boolean => BUILDS.some(one => one.test(text))

// Without a card there is no button, whatever it is called, and nothing it says
// it will do now will happen.
const POINTS = [
  /\b(?:click|press|hit|tap)(?:ing)?\b.{0,30}(?:\b(?:button|card)\b|\*\*|["“”`]|\b(?:start|add|save|yes)\b)/iu,
  /\b(?:card|button) (?:below|above|here|there)\b|\bbutton to (?:start|add|save|confirm|begin)\b/iu,
  /\bI(?:['’]ll| will)(?: now| go ahead and)? (?:start|add|create|schedule|put|file|pause|queue|save|set)\b/iu,
]
export const pointsAtCard = (text: string): boolean => POINTS.some(one => one.test(text))
// The text without the sentences that do.
export const withoutPointing = (text: string): string =>
  text.split('\n').map(line => (pointsAtCard(line) ? line.split(/(?<=[.!?])\s+/).filter(one => !pointsAtCard(one)).join(' ') : line)).join('\n').replace(/\n{3,}/g, '\n\n').trim()

// gpt-oss at times writes its plan for the answer in front of the answer, in
// one first paragraph that ends with "Let's respond."
export const withoutThinking = (text: string): string => {
  const plan = /^(?:we|i|the user|the person|user|need)\b[^\n]*?\blet['’]?s (?:respond|answer|write|reply|produce|craft)\b[^.\n]*\.\s*(?=\S)/iu.exec(text)

  return plan === null ? text : text.slice(plan[0].length)
}
