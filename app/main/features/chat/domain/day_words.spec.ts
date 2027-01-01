import { describe, expect, it } from 'vitest'

import { dayLine, dayOf, timeOf } from './day_words'

// A Thursday.
const TODAY = '2026-12-31'

describe('the day someone means', () => {
  it.each([
    ['2027-01-10', '2027-01-10'], ['today', '2026-12-31'], ['tomorrow', '2027-01-01'], ['monday', '2027-01-04'], ['on Friday', '2027-01-01'], ['next friday', '2027-01-08'], ['Thursday', '2027-01-07'], ['this sunday', '2027-01-03'],
    ['january 10', '2027-01-10'], ['Jan 10th', '2027-01-10'], ['10 jan', '2027-01-10'], ['the 10th of January', '2027-01-10'], ['10 January 2028', '2028-01-10'], ['December 31', '2026-12-31'], ['December 30', '2027-12-30'],
    ['in 3 days', '2027-01-03'], ['in a week', '2027-01-07'], ['in two weeks', '2027-01-14'], ['next week', '2027-01-04'], ['2027-01-04T15:00', '2027-01-04'],
  ])('%s', (words, day) => {
    expect(dayOf(words, TODAY)).toBe(day)
  })

  it.each(['', 'soon', 'february 30', '2026-02-30', 'the 40th of may', 'someday', 'in 900 weeks'])('%s is no day', words => {
    expect(dayOf(words, TODAY)).toBeNull()
  })
})

describe('the time someone means', () => {
  it.each([['15:00', '15:00'], ['9:30', '09:30'], ['3pm', '15:00'], ['3:15 PM', '15:15'], ['12 am', '00:00'], ['12pm', '12:00'], ['noon', '12:00'], ['2027-01-04T15:00', '15:00'], ['at 8', '08:00'], ['15h30', '15:30']])('%s', (words, time) => {
    expect(timeOf(words)).toBe(time)
  })

  it.each(['', 'later', '25:00', '13pm', '9:75'])('%s is no time', words => {
    expect(timeOf(words)).toBeNull()
  })
})

it('writes a day with its name, and the year only when it is another', () => {
  expect(dayLine('2026-12-31', TODAY)).toBe('Thu 31 Dec')
  expect(dayLine('2027-01-04', TODAY)).toBe('Mon 4 Jan 2027')
})
