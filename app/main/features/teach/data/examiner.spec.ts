import { afterEach, describe, expect, it } from 'vitest'

import { type Examiner, startExaminer } from './examiner'

// A real child process that plays the examiner, so the pipes are tested too.
const TASK = { task: 'q-1', family: 'legs', template: 'crab', critical: false, text: 'How many legs has a crab?' }
const PAPER = { origin: 'lab', scorer: 'exact-1', suite: 'legs-1', split: 'held-out', tasks: [TASK, { ...TASK, task: 'q-2', critical: true }] }
const program = (paper: unknown, reply = '({ task: a.task, pass: a.output === "10" })', more = '') =>
  `${more};console.log(${JSON.stringify(typeof paper === 'string' ? paper : JSON.stringify(paper))});require('readline').createInterface({input:process.stdin}).on('line',l=>{const a=JSON.parse(l);console.log(JSON.stringify(${reply}))})`
let open: Examiner[] = []
const start = async (code: string) => {
  const examiner = await startExaminer(process.execPath, ['-e', code], process.cwd())
  open.push(examiner)

  return examiner
}
afterEach(async () => {
  await Promise.all(open.map(e => e.close()))
  open = []
})

describe('the examiner', () => {
  it('sends its paper and marks answers', async () => {
    const examiner = await start(program(PAPER))
    expect(examiner).toMatchObject(PAPER)
    expect(await examiner.mark('q-1', '10')).toBe(true)
    expect(await examiner.mark('q-2', 'zehn ☕\nfoo')).toBe(false)
  })

  it('keeps only the question: whatever else it sends is dropped', async () => {
    const examiner = await start(program({ ...PAPER, answers: ['10'], tasks: [{ ...TASK, answer: '10' }] }))
    expect(JSON.stringify(examiner)).not.toContain('answer')
  })

  it('can say it does not know', async () => {
    expect(await (await start(program(PAPER, '({ task: a.task, pass: null })'))).mark('q-1', 'x')).toBeNull()
  })

  it.each([
    ['no JSON', 'hello'],
    ['no tasks', { ...PAPER, tasks: [] }],
    ['no origin', { ...PAPER, origin: '' }],
    ['a bad name', { ...PAPER, tasks: [{ ...TASK, family: 'Has Spaces' }] }],
    ['an empty question', { ...PAPER, tasks: [{ ...TASK, text: ' ' }] }],
    ['the same question twice', { ...PAPER, tasks: [TASK, TASK] }],
    ['a critical that is not yes or no', { ...PAPER, tasks: [{ ...TASK, critical: 'yes' }] }],
  ])('refuses a paper with %s', async (_, paper) => {
    await expect(start(program(paper))).rejects.toThrow()
  })

  it.each([
    ['another task', '({ task: "q-9", pass: true })'],
    ['a verdict that is not yes or no', '({ task: a.task, pass: 1 })'],
  ])('refuses a mark for %s', async (_, reply) => {
    await expect((await start(program(PAPER, reply))).mark('q-1', '10')).rejects.toThrow('something else')
  })

  it('says why when the program is missing or stops', async () => {
    await expect(startExaminer('no-such-program', [], process.cwd())).rejects.toThrow("didn't start")
    await expect(start('console.error("no puzzles");process.exit(3)')).rejects.toThrow('no puzzles')
    const examiner = await start(program(PAPER, '(process.exit(4))'))
    await expect(examiner.mark('q-1', '10')).rejects.toThrow('stopped (4)')
  })

  it("doesn't hand over this computer's environment", async () => {
    process.env.QUEUE_TEA_TEST_SECRET = 'abc'
    const examiner = await start(program({ ...PAPER, origin: 'x' }, '({ task: a.task, pass: process.env.QUEUE_TEA_TEST_SECRET === undefined })'))
    delete process.env.QUEUE_TEA_TEST_SECRET
    expect(await examiner.mark('q-1', '')).toBe(true)
  })
})
