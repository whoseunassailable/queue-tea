import { expect, it } from 'vitest'

import { buildsOnIt, claimsCard, claimsDone, pointsAtCard, withoutPointing, withoutThinking } from './claims'

it.each([
  '✅ **Mend the gate** has been queued to start.', "I've queued two new quests for you:", 'I’ve added them.', 'I have started it.', 'I just added the quest.', 'The quest is now running.', 'Both quests have been added to the backlog.', 'Done! Anything else?', 'Done — it is high now.',
])('hears a claim in “%s”', text => expect(claimsDone(text)).toBe(true))

it.each([
  'Here is a card to add them. Once you approve, they’ll be queued.', 'I would start the gate first.', 'The parser quest was added last week by someone.', 'It is done when the tests pass.', 'I’ve read the file: it starts a timer.', 'Should I add it?', 'You have started three quests today.',
])('hears none in “%s”', text => expect(claimsDone(text)).toBe(false))

it.each(['“Paint the shed” is now back in the backlog.', 'It’s added to the backlog; you can start it when you’re ready.', 'Here are the two new quests queued for you:', 'They are in the backlog.'])('hears that a card was already done in “%s”', text => expect(claimsCard(text)).toBe(true))
it.each(['Here it is, with the browser check added.', 'It waits for your yes.', 'This adds it to the backlog once you agree.'])('hears no such thing in “%s”', text => expect(claimsCard(text)).toBe(false))

it.each(['Click the “Brew now” button on the card when you’re ready.', 'Just hit Yes to pause it.', 'Done, but the app will show you a card.'])('hears words about a button or an end in “%s”, which only the card itself can say', text => expect(claimsCard(text)).toBe(true))

it('hears words that build on a card as if it had been pressed', () => {
  for (const text of ['You’re welcome! The two quests are queued now.', 'Now that it’s paused, start the next.', 'It is now paused.', 'Now that the two quests have been added, pick one.']) expect(buildsOnIt(text), text).toBe(true)
  for (const text of ['Paint the shed is running.', 'You can start it now.', 'It was added in May.', 'You’re welcome!']) expect(buildsOnIt(text), text).toBe(false)
})

it('leaves out the thinking a model wrote before its answer', () => {
  expect(withoutThinking('We have recent commits. Need to answer what changed. Let\'s respond.Here’s a quick rundown:\n\n- One')).toBe('Here’s a quick rundown:\n\n- One')
  expect(withoutThinking('The user asks for a name. We should be short. Let’s answer.\n\nPear.')).toBe('Pear.')
  for (const text of ['Let’s write. Then we test.', 'We need to fix the gate first. Let’s start with the hinge.', 'We have three quests. I would start the gate.', 'The user asks twice. Let’s respond.']) expect(withoutThinking(text), text).toBe(text)
})

it('knows the other words for having done it', () => {
  expect(claimsCard('I’ve asked Tea-DD to add a test that focuses on the boundary.')).toBe(true)
  expect(buildsOnIt('I’ve already placed that quest in the backlog.')).toBe(true)
  expect(buildsOnIt('You asked whether to pause it.')).toBe(false)
  expect(claimsDone('You asked me to add two.')).toBe(false)
})

it('knows words that point at a card or promise one', () => {
  for (const text of ['Hit the button to start it.', 'When you press **Start**, it begins.', 'I’ll start “Dark mode” for you now.', "I'll add it to the calendar.", 'The card below has the steps.']) expect(pointsAtCard(text), text).toBe(true)
  for (const text of ['I would start with dark mode.', 'The Start button calls startQuest.', "I'll look at it with you.", 'Say “start it” and it begins.']) expect(pointsAtCard(text), text).toBe(false)
})

it('takes only the sentences out that point at a card', () => {
  expect(withoutPointing('Dark mode is small. Hit the button to start it.\n\nIt takes an hour.')).toBe('Dark mode is small.\n\nIt takes an hour.')
  expect(withoutPointing("I'll start it now.")).toBe('')
})
