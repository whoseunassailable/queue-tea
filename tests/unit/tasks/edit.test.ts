import { expect, test } from 'claude-code/testing'

import { editTaskUseCase } from '../../../hooks/features/tasks/domain/usecases/edit_task'
import { fileTaskUseCase } from '../../../hooks/features/tasks/domain/usecases/file_task'
import { removeTaskUseCase } from '../../../hooks/features/tasks/domain/usecases/remove_task'
import { restoreTaskUseCase } from '../../../hooks/features/tasks/domain/usecases/restore_task'
import { tasksDepsOf } from '../../../hooks/features/tasks/tasks_providers'
import { emptyRecord, parseRecord } from '../../../hooks/shared/records/data/datasources/record_source'
import type { Task } from '../../../types'
import { CTX, fakePorts, makeTask, memoryHost } from '../../helpers'

const setup = (tasks: Task[]) => {
  const mem = memoryHost({ files: { [CTX.file]: JSON.stringify({ ...emptyRecord('p', '/p'), tasks }) } })

  return { mem, deps: tasksDepsOf(fakePorts(mem).ports, CTX) }
}

const onDisk = (mem: ReturnType<typeof memoryHost>) => {
  const read = parseRecord(mem.files.get(CTX.file)!)
  if (read === 'unreadable') throw new Error('should read')

  return read
}

test('an edit changes only what it names', async () => {
  const task = makeTask({ title: 'Old', description: 'Kept', difficulty: { expected: 'light', actual: null } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { title: 'New', difficulty: 'hard', criteria: ['Passes'] })

  expect(onDisk(mem).tasks[0]).toMatchObject({ title: 'New', description: 'Kept', criteria: ['Passes'], difficulty: { expected: 'hard', actual: null } })
})

test('a description can be cleared', async () => {
  const task = makeTask({ description: 'Gone soon' })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { description: null })

  expect(onDisk(mem).tasks[0]?.description).toBe(null)
})

test('a finished task keeps what it said', async () => {
  const task = makeTask({ state: 'done', title: 'Won' })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { title: 'Changed' })

  expect(onDisk(mem).tasks[0]?.title).toBe('Won')
})

test('a removed task comes back to the queue', async () => {
  const task = makeTask()
  const { mem, deps } = setup([task])

  await removeTaskUseCase(deps, task.id)
  expect(onDisk(mem).tasks[0]?.state).toBe('removed')

  await restoreTaskUseCase(deps, task.id)
  expect(onDisk(mem).tasks[0]?.state).toBe('queued')
})

test('restoring leaves a task that was not removed as it is', async () => {
  const task = makeTask({ state: 'done' })
  const { mem, deps } = setup([task])

  await restoreTaskUseCase(deps, task.id)

  expect(onDisk(mem).tasks[0]?.state).toBe('done')
})

test('a task can be filed with its description and criteria', async () => {
  const { mem, deps } = setup([])

  await fileTaskUseCase(deps, CTX, { text: 'A', title: 'A', priority: 'mid', difficulty: 'light', intent: 'improving', description: 'Why', criteria: ['Done when'] })

  expect(onDisk(mem).tasks[0]).toMatchObject({ title: 'A', description: 'Why', criteria: ['Done when'], state: 'queued' })
})

test('a task filed without them has neither', async () => {
  const { mem, deps } = setup([])

  await fileTaskUseCase(deps, CTX, { text: 'A', title: 'A', priority: 'mid', difficulty: 'light', intent: 'improving' })

  expect(onDisk(mem).tasks[0]).toMatchObject({ description: null, criteria: [] })
})

test('filing without helpers gives every quest helper on', async () => {
  const { mem, deps } = setup([])

  await fileTaskUseCase(deps, CTX, { text: 'x', title: 'X', priority: 'mid', difficulty: 'medium', intent: 'improving' })

  expect(onDisk(mem).tasks[0]?.helpers).toEqual({ on: ['commit-chai-n', 'mocha-mockup', 'chai-pter', 'tea-dd', 'tea-cide'], ran: [], reminded: false })
})

test('filing with helpers saves them as the on list', async () => {
  const { mem, deps } = setup([])

  await fileTaskUseCase(deps, CTX, { text: 'x', title: 'X', priority: 'mid', difficulty: 'medium', intent: 'improving', helpers: ['commit-chai-n'] })

  expect(onDisk(mem).tasks[0]?.helpers.on).toEqual(['commit-chai-n'])
})

test('editing helpers keeps what ran and the reminder', async () => {
  const task = makeTask({ helpers: { on: ['tea-dd'], ran: ['tea-dd'], reminded: true } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { helpers: [] })

  expect(onDisk(mem).tasks[0]?.helpers).toEqual({ on: [], ran: ['tea-dd'], reminded: true })
})

test('a finished task keeps its helpers', async () => {
  const task = makeTask({ state: 'done', helpers: { on: ['tea-dd'], ran: [], reminded: false } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { helpers: [] })

  expect(onDisk(mem).tasks[0]?.helpers.on).toEqual(['tea-dd'])
})

test("picking a profile in an edit makes it Rohan's, over Tea-DD's", async () => {
  const task = makeTask({ testProfile: { id: 'standard', by: 'tea-dd', reason: 'one feature' } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { testProfile: 'critical' })

  expect(onDisk(mem).tasks[0]?.testProfile).toEqual({ id: 'critical', by: 'rohan' })
})

test('a null profile lets Tea-DD pick again: the profile is gone', async () => {
  const task = makeTask({ state: 'current', testProfile: { id: 'quick', by: 'rohan' } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { testProfile: null })

  expect(onDisk(mem).tasks[0]?.testProfile).toBeUndefined()
  expect(Object.keys(JSON.parse(mem.files.get(CTX.file)!).tasks[0])).not.toContain('testProfile')
})

test('an edit that names no profile keeps the one there', async () => {
  const task = makeTask({ testProfile: { id: 'deep', by: 'tea-dd', reason: 'a new tool' } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { title: 'Renamed' })

  expect(onDisk(mem).tasks[0]?.testProfile).toEqual({ id: 'deep', by: 'tea-dd', reason: 'a new tool' })
})

test('a finished task keeps its profile', async () => {
  const task = makeTask({ state: 'done', testProfile: { id: 'deep', by: 'tea-dd', reason: 'a new tool' } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { testProfile: null })
  await editTaskUseCase(deps, task.id, { testProfile: 'quick' })

  expect(onDisk(mem).tasks[0]?.testProfile).toEqual({ id: 'deep', by: 'tea-dd', reason: 'a new tool' })
})

test('a due date is set, moved and cleared, and clearing leaves no field behind', async () => {
  const task = makeTask({ title: 'Ship' })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { due: '2026-12-01' })
  expect(onDisk(mem).tasks[0]?.due).toBe('2026-12-01')

  await editTaskUseCase(deps, task.id, { title: 'Ship it' })
  expect(onDisk(mem).tasks[0]).toMatchObject({ title: 'Ship it', due: '2026-12-01' })

  await editTaskUseCase(deps, task.id, { due: '2026-12-08' })
  expect(onDisk(mem).tasks[0]?.due).toBe('2026-12-08')

  await editTaskUseCase(deps, task.id, { due: null })
  expect(Object.keys(onDisk(mem).tasks[0] ?? {})).not.toContain('due')
})

test('clearing a due date keeps the test profile, and the other way round', async () => {
  const task = makeTask({ due: '2026-12-01', testProfile: { id: 'deep', by: 'rohan' } })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { due: null })
  expect(onDisk(mem).tasks[0]?.testProfile).toEqual({ id: 'deep', by: 'rohan' })

  await editTaskUseCase(deps, task.id, { due: '2026-12-02', testProfile: null })
  expect(onDisk(mem).tasks[0]).toMatchObject({ due: '2026-12-02' })
  expect(onDisk(mem).tasks[0]?.testProfile).toBeUndefined()
})

test('a finished task keeps its due date', async () => {
  const task = makeTask({ state: 'done', due: '2026-11-01' })
  const { mem, deps } = setup([task])

  await editTaskUseCase(deps, task.id, { due: '2026-12-01' })

  expect(onDisk(mem).tasks[0]?.due).toBe('2026-11-01')
})
