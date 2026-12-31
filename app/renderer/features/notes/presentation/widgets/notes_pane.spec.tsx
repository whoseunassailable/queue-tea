// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { Note, NotesView } from '../../../../../shared/notes'
import { fakeEngine, note } from '../../../../test_support'
import { NotesPane } from './notes_pane'

const whole = vi.fn()
const Host = ({ engine }: { engine: EngineApi }) => {
  const [opened, setOpened] = useState<string | null>(null)

  return <NotesPane engine={engine} realm="demo" quests={new Map()} opened={opened} onOpened={setOpened} onWholePage={whole} onOpenQuest={() => {}} onWeb={() => {}} />
}
const viewOf = (...notes: Note[]): NotesView => ({ notes, unreadable: [], folder: '/n' })
const NOTES = [
  note({ id: 'n-1', title: 'Old plan', updated: '2026-11-01T10:00:00+00:00', body: '- [ ] buy tea\n- [x] boil water' }),
  note({ id: 'n-2', title: 'New plan', updated: '2026-12-01T10:00:00+00:00', body: 'See [[Old plan]].' }),
  note({ id: 'n-3', title: 'Kept on top', updated: '2026-10-01T10:00:00+00:00', isPinned: true }),
  note({ id: 'n-4', title: 'Put away', updated: '2026-12-02T10:00:00+00:00', isArchived: true }),
]
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
const press = async (work: () => unknown) => {
  work()
  await settle()
}
const show = async (notes: Note[] = NOTES, over: Partial<EngineApi> = {}) => {
  const fake = fakeEngine({ readNotes: vi.fn(async () => ({ ok: true as const, data: viewOf(...notes) })), ...over })
  render(<Host engine={fake.engine} />)
  await settle()

  return fake
}
const titles = () => [...document.querySelectorAll('.np-list b')].map(one => one.textContent)
const jotBox = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Jot an idea' })

afterEach(() => {
  cleanup()
  whole.mockClear()
})

describe('the realm’s notes beside the chat', () => {
  it('lists pinned notes first, then the newest, and not the ones put away', async () => {
    await show()
    expect(titles()).toEqual(['Kept on top', 'New plan', 'Old plan'])
  })

  it('finds notes by their words, and says when none holds them', async () => {
    await show()
    const box = screen.getByRole('searchbox', { name: 'Find a note' })
    fireEvent.input(box, { target: { value: 'tea' } })
    expect(titles()).toEqual(['Old plan'])
    fireEvent.input(box, { target: { value: 'coffee' } })
    expect(screen.getByText('No note holds those words.')).toBeTruthy()
  })

  it('opens a note, follows its links, and goes back', async () => {
    await show()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /New plan/ })))
    expect(screen.getByRole('heading', { name: 'New plan' })).toBeTruthy()
    await press(() => fireEvent.click(screen.getByRole('button', { name: 'Old plan' })))
    expect(screen.getByRole('heading', { name: 'Old plan' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Write in it' }))
    expect(whole).toHaveBeenCalledWith('n-1')
    await press(() => fireEvent.click(screen.getByRole('button', { name: /All notes/ })))
    expect(titles()).toHaveLength(3)
  })

  it('ticks a line with the stamp it read, and changes nothing else', async () => {
    const { engine } = await show()
    await press(() => fireEvent.click(screen.getByRole('button', { name: /Old plan/ })))
    await press(() => fireEvent.click(screen.getAllByRole('checkbox')[0]!))
    expect(engine.saveNote).toHaveBeenCalledWith('demo', 'n-1', expect.objectContaining({ title: 'Old plan', folder: 'Ideas', body: '- [x] buy tea\n- [x] boil water' }), 's-1')
  })

  it('doesn’t write over a note changed somewhere else: it says so and shows the newer one', async () => {
    const newer = { ...NOTES[0]!, body: '- [ ] buy coffee', stamp: 's-9' }
    const { engine } = await show(NOTES, { saveNote: vi.fn(async () => ({ ok: true as const, data: { kind: 'changed' as const, note: newer } })) })
    await press(() => fireEvent.click(screen.getByRole('button', { name: /Old plan/ })))
    vi.mocked(engine.readNotes).mockResolvedValue({ ok: true, data: viewOf(newer) })
    await press(() => fireEvent.click(screen.getAllByRole('checkbox')[0]!))
    expect(screen.getByRole('alert').textContent).toMatch(/changed somewhere else/)
    expect(screen.getByText('buy coffee')).toBeTruthy()
  })

  it('jots an idea into the Inbox, and keeps the words when that fails', async () => {
    const made = viewOf(...NOTES, note({ id: 'n-9', title: 'A kettle', updated: '2026-12-30T10:00:00+00:00' }))
    const { engine } = await show(NOTES, { createNote: vi.fn().mockResolvedValueOnce({ ok: false, error: { message: 'The disk is full.' } }).mockResolvedValue({ ok: true, data: { view: made, id: 'n-9' } }) })
    fireEvent.input(jotBox(), { target: { value: 'A kettle' } })
    await press(() => fireEvent.submit(jotBox().form!))
    expect(screen.getByRole('alert').textContent).toBe('The disk is full.')
    expect(jotBox().value).toBe('A kettle')
    await press(() => fireEvent.submit(jotBox().form!))
    expect(engine.createNote).toHaveBeenLastCalledWith('demo', { title: 'A kettle', folder: 'Inbox', body: '' })
    expect(jotBox().value).toBe('')
    expect(titles()).toContain('A kettle')
  })

  it('says when there is no note, or none could be read', async () => {
    await show([])
    expect(screen.getByText('No notes in this realm yet. Jot the first one above.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Open the Notes page' }))
    expect(whole).toHaveBeenCalledWith(null)
    await press(() => fireEvent.submit(jotBox().form!))
    expect(screen.getByRole('alert').textContent).toBe('Type an idea first.')
    cleanup()
    await show([], { readNotes: vi.fn(async () => ({ ok: false as const, error: { message: 'The notes can’t be read.' } })) })
    expect(screen.getByText('The notes can’t be read.')).toBeTruthy()
  })
})
