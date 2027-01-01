import { isDay } from '../../../../shared/calendar'

// Days and times in the words people and models use for them.

const DAY_MS = 86_400_000
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const NUMBERS = new Map(['a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].map((word, i) => [word, i + 1]))
const FURTHEST_DAYS = 3_660

const plus = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
const weekdayOf = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay()
const begins = (names: readonly string[], word: string): number => (word.length < 3 ? -1 : names.findIndex(name => name.startsWith(word)))

// null for words that name no day. A weekday is the next one to come.
export const dayOf = (words: string, today: string): string | null => {
  const text = words.trim().toLowerCase().replace(/[,.]/g, ' ').replace(/\s+/g, ' ').replace(/^(?:on|by|until|at|for) /, '').replace(/^the /, '').trim()
  const whole = /^(\d{4}-\d{2}-\d{2})(?:t.*)?$/.exec(text)?.[1]
  if (whole !== undefined) return isDay(whole) ? whole : null
  if (text === 'today' || text === 'tonight') return today
  if (text === 'tomorrow') return plus(today, 1)
  if (text === 'next week') return plus(today, ((8 - weekdayOf(today)) % 7) || 7)
  const ahead = /^in (\d{1,4}|[a-z]+) (day|week)s?$/.exec(text)
  if (ahead?.[1] !== undefined) {
    const days = (NUMBERS.get(ahead[1]) ?? Number(ahead[1])) * (ahead[2] === 'week' ? 7 : 1)

    return days >= 0 && days <= FURTHEST_DAYS ? plus(today, days) : null
  }
  const named = /^(next |this |coming )?([a-z]+)$/.exec(text)
  const weekday = named?.[2] === undefined ? -1 : begins(WEEKDAYS, named[2])
  if (weekday !== -1) return plus(today, ((weekday - weekdayOf(today) + 7) % 7 || 7) + (named?.[1] === 'next ' && weekdayOf(today) < (weekday || 7) ? 7 : 0))
  const dated = /^([a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(text)
  const turned = /^(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]+)(?: (\d{4}))?$/.exec(text)
  const [month, date, year] = dated !== null ? [dated[1], dated[2], dated[3]] : turned !== null ? [turned[2], turned[1], turned[3]] : []
  const number = month === undefined ? -1 : begins(MONTHS, month)
  if (number === -1 || date === undefined) return null
  const inYear = (one: string): string => `${one}-${String(number + 1).padStart(2, '0')}-${date.padStart(2, '0')}`
  const soonest = inYear(year ?? today.slice(0, 4))
  const day = year === undefined && soonest < today ? inYear(String(Number(today.slice(0, 4)) + 1)) : soonest

  return isDay(day) ? day : null
}

// What is off when a model puts a thing on another weekday than the one the
// person named. null when they named none, or more than one.
export const wrongWeekday = (asked: string, day: string, today: string): string | null => {
  const named = [...new Set(WEEKDAYS.filter(name => new RegExp(`\\b${name}s?\\b`, 'i').test(asked)))]
  const [only] = named
  const got = WEEKDAYS[weekdayOf(day)]
  if (named.length !== 1 || only === undefined || got === only) return null

  return `They said ${only}, and ${day} is a ${got}. The next ${only} is ${dayOf(only, today)}.`
}

// As HH:MM on a 24-hour clock.
export const timeOf = (words: string): string | null => {
  const text = words.trim().toLowerCase().replace(/^\d{4}-\d{2}-\d{2}t/, '').replace(/^at /, '').replace(/[. ]/g, '')
  if (text === 'noon') return '12:00'
  const [, hour, minute = '00', half] = /^(\d{1,2})(?:[:h](\d{2}))?(am|pm)?$/.exec(text) ?? []
  if (hour === undefined) return null
  const number = Number(hour)
  if (Number(minute) > 59 || number > 23 || (half !== undefined && (number < 1 || number > 12))) return null
  const hours = half === undefined ? number : (number % 12) + (half === 'pm' ? 12 : 0)

  return `${String(hours).padStart(2, '0')}:${minute}`
}

// "Mon 4 Jan 2027", and without the year in this one.
export const dayLine = (day: string, today: string): string => {
  const short = (names: readonly string[], i: number): string => `${names[i]?.[0]?.toUpperCase()}${names[i]?.slice(1, 3)}`

  return `${short(WEEKDAYS, weekdayOf(day))} ${Number(day.slice(8))} ${short(MONTHS, Number(day.slice(5, 7)) - 1)}${day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`}`
}
