import { STEPS } from '../constants/limits'
import type { Lesson } from '../entities/records'
import { utf8 } from './sha256'

const STEPS_HEAD = 'Work in these steps, in order:'

export const stepsOf = (text: string): string[] => text.split('\n')

// One step to a line, none blank and none too long, so what a person reviewed is what the model is given.
export const areSteps = (text: string): boolean => {
  const steps = stepsOf(text)

  return steps.length >= STEPS.min && steps.length <= STEPS.max && steps.every(step => step.trim() !== '' && !step.includes('\r') && utf8(step).length <= STEPS.bytes)
}

// What the model is given: a lesson's own words, or a workflow's steps with their numbers.
export const taughtText = ({ form, text }: Lesson): string =>
  form === 'steps' ? [STEPS_HEAD, ...stepsOf(text).map((step, at) => `${at + 1}. ${step}`)].join('\n') : text
