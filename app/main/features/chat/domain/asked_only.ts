import type { Priority } from '../../../../../types'
import { asksAnother } from './chat_turns'

// A model that is asked for one change likes to make three. What the person
// said decides: the words of a quest stay as they are when only its priority,
// its day or its order was named, and no day is made up.

type Change = { title?: string; description?: string; criteria?: string[]; priority?: Priority; due?: string; waitsFor?: string[] }

const SAYS_FACTS = /\b(?:priority|urgent|high|mid|low|okay|due|deadline|wait|waits|until|after|before|once|done by|finished by)\b/i
const SAYS_WORDS = /\b(?:descri\w*|title|rename|call it|criteri\w*|done when|says?|text|write|word\w*|mention|include|add|explain|update|for)\b/i
const SAYS_DAY = /\b(?:to(?:day|night|morrow)|days?|weeks?|months?|due|deadline|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*|\d+)\b/i
// Fewer are an answer to what was said before, which may name all of it.
const LEAST_WORDS = 4

const SAYS_START = /\b(?:start\w*|begin\w*|run|resume|continue|work(?:ing)? on|tackle|kick|go|going|let'?s (?:do|get|have)|do (?:it|that|this|them|those|these|both|one|(?:the |number |no\.? ?|#)?(?:\w+ one|first|second|third|last|other|one|two|three|\d+))|take|pick|next)\b/i
// Few words may be a yes to what was said before.
export const mayStart = (asked: string): boolean => !asksAnother(asked) && (asked.trim().split(/\s+/).length < LEAST_WORDS || SAYS_START.test(asked))

export const onlyAsked = (asked: string, change: Change, now: Priority | undefined): Change => {
  const { title, description, criteria, priority, due, waitsFor } = change
  const isWhole = asked.trim().split(/\s+/).length >= LEAST_WORDS
  const isFacts = isWhole && SAYS_FACTS.test(asked) && !SAYS_WORDS.test(asked) && (priority ?? due ?? waitsFor) !== undefined

  return {
    ...(isFacts ? {} : { ...(title === undefined ? {} : { title }), ...(description === undefined ? {} : { description }), ...(criteria === undefined ? {} : { criteria }) }),
    ...(priority === undefined || (priority === now && (title ?? description ?? criteria ?? due ?? waitsFor) !== undefined) ? {} : { priority }),
    ...(due === undefined || (isWhole && !SAYS_DAY.test(asked)) ? {} : { due }),
    ...(waitsFor === undefined ? {} : { waitsFor }),
  }
}
