// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BoardEntry, Choices, EngineApi, ProjectView, Reply } from '../../../../shared/engine_api'
import { App } from '../../../app/app'
import { t } from '../../../l10n/en'
import { activeQuest, fakeEngine, projectView, quest } from '../../../test_support'
import { createWorkspace } from '../../workspace/state_management/workspace_store'

const KEY = 'a-000001'
const FIRST = quest({ id: 'first', title: 'First quest', isStar: true, why: 'mid', priority: 'mid' })
const SECOND = quest({ id: 'second', title: 'Second quest', priority: 'high' })
const SAGA: BoardEntry = { kind: 'saga', quest: quest({ id: 'saga', title: 'The saga' }), chapters: [quest({ id: 'chapter', title: 'A chapter', parents: [{ id: 'saga', title: 'The saga' }] })], progress: { done: 0, total: 1, current: 0, blocked: 0 }, hasStar: false, shared: [] }
const BOARD = projectView(KEY, { ready: [{ kind: 'quest', quest: FIRST }, { kind: 'quest', quest: SECOND }, SAGA], canStart: 4 })
const CHOICES: Choices = {
  features: [{ id: 'saga', title: 'The saga', detail: '0/1 done', progress: { done: 0, total: 1 } }],
  lone: [{ id: 'second', title: 'Second quest', detail: null }],
  parents: [{ id: 'saga', title: 'The saga', detail: '0/1 done' }],
  waitFor: [{ id: 'second', title: 'Second quest', detail: null }],
}

const open = async (over: Partial<EngineApi> = {}, view: ProjectView = BOARD) => {
  const { engine } = fakeEngine({
    readProject: async () => ({ ok: true, data: view }),
    readChoices: async () => ({ ok: true, data: CHOICES }),
    ...over,
  })
  const workspace = createWorkspace(engine)
  // Inside act, so the page's effects have run and its keys are listening.
  await act(async () => {
    render(<App workspace={workspace} engine={engine} />)
    await workspace.start()
  })

  return { engine, workspace }
}

const key = (name: string, over: KeyboardEventInit = {}) => fireEvent.keyDown(document.body, { key: name, ...over })
const dialog = () => screen.getByRole('dialog')

beforeEach(() => {
  window.location.hash = '#/quests'
})
afterEach(cleanup)

describe('the priority chip', () => {
  it('opens its five choices and saves the one picked', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getAllByRole('button', { name: t.edit.priorityOf('Second quest', 'High') })[0]!)
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Urgent/ }))

    expect(engine.setPriority).toHaveBeenCalledWith(KEY, 'second', 'urgent')
  })

  it('picking the same priority writes nothing', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getAllByRole('button', { name: t.edit.priorityOf('Second quest', 'High') })[0]!)
    fireEvent.click(screen.getByRole('menuitemradio', { name: /High/ }))

    expect(engine.setPriority).not.toHaveBeenCalled()
  })
})

describe('the keys on the board', () => {
  it('move the selection and act on it', async () => {
    const { engine } = await open()

    key('ArrowDown')
    await waitFor(() => expect(document.querySelector('.qrow.sel .qc-title')?.textContent).toBe('Second quest'))

    key('1')
    expect(engine.setPriority).toHaveBeenCalledWith(KEY, 'second', 'urgent')

    key('f')
    expect(engine.togglePlayNext).toHaveBeenCalledWith(KEY, 'second')
  })

  it('x removes a plain quest at once, with Undo offered', async () => {
    const { engine } = await open()

    key('x')

    expect(engine.removeQuest).toHaveBeenCalledWith(KEY, 'first')
    await waitFor(() => expect(screen.getByRole('button', { name: t.edit.undo })).toBeTruthy())
  })

  it('⌘Z undoes the last edit', async () => {
    const { engine } = await open()
    key('x')
    await waitFor(() => expect(screen.getByRole('button', { name: t.edit.undo })).toBeTruthy())

    key('z', { metaKey: true })

    await waitFor(() => expect(engine.restoreQuest).toHaveBeenCalledWith(KEY, 'first'))
  })

  it('letters type normally inside a text field', async () => {
    const { engine } = await open()
    const box = screen.getByRole('textbox', { name: t.actions.addCriterion })

    fireEvent.keyDown(box, { key: 'x' })
    fireEvent.keyDown(box, { key: '1' })

    expect(engine.removeQuest).not.toHaveBeenCalled()
    expect(engine.setPriority).not.toHaveBeenCalled()
  })

  it('stay out of the way while a sheet is open', async () => {
    const { engine } = await open()
    key('k')
    await waitFor(() => expect(dialog()).toBeTruthy())

    key('x')

    expect(engine.removeQuest).not.toHaveBeenCalled()
  })
})

describe('sagas', () => {
  it('fold, and the fold survives in the settings', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getByRole('button', { name: t.actions.fold('The saga') }))

    await waitFor(() => expect(screen.queryByText('A chapter')).toBe(null))
    expect(screen.getByRole('button', { name: t.actions.addChapterTo('The saga') }).closest('.qrow')).toBeTruthy()
    expect(engine.saveSettings).toHaveBeenCalledWith({ folds: { [KEY]: ['saga'] } })
  })

  it('a folded saga holding the ★ still shows it', async () => {
    const star = quest({ id: 'star', title: 'Star chapter', isStar: true, why: 'urgent', parents: [{ id: 'saga', title: 'The saga' }] })
    const view = projectView(KEY, { canStart: 1, ready: [{ ...SAGA, chapters: [star], hasStar: true, shared: [] } as BoardEntry] })
    await open({ readSettings: async () => ({ ok: true, data: { sky: 'day', isCalm: false, lastProject: null, folds: { [KEY]: ['saga'] }, terminal: 'terminal', chronicleScope: 'realm', letterKeys: true, realmAccounts: {} } }) }, view)

    expect(document.querySelector('.qrow .qc-title')?.textContent).toBe('The saga')
    expect(screen.getByText('★ Star chapter · urgent')).toBeTruthy()
  })

  it('take a chapter inline, which counts as the pick', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getByRole('button', { name: t.actions.addChapter }))
    const box = screen.getByLabelText(t.form.chapterHint('The saga'))
    fireEvent.input(box, { target: { value: 'One more' } })
    fireEvent.keyDown(box, { key: 'Enter' })

    await waitFor(() => expect(engine.fileQuest).toHaveBeenCalled())
    expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ title: 'One more', parent: { kind: 'task', id: 'saga' } }))
  })

  it('a blank chapter says what is wrong and files nothing', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getByRole('button', { name: t.actions.addChapter }))
    fireEvent.keyDown(screen.getByLabelText(t.form.chapterHint('The saga')), { key: 'Enter' })

    await waitFor(() => expect(screen.getByText(t.form.titleRequired)).toBeTruthy())
    expect(engine.fileQuest).not.toHaveBeenCalled()
  })
})

describe('New quest', () => {
  const openSheet = async (over: Partial<EngineApi> = {}, view: ProjectView = BOARD) => {
    const opened = await open(over, view)
    fireEvent.click(screen.getAllByRole('button', { name: t.actions.newQuest })[0]!)
    await waitFor(() => expect(within(dialog()).getByLabelText(`${t.form.title} *`)).toBeTruthy())

    return opened
  }
  const title = () => within(dialog()).getByLabelText(`${t.form.title} *`)
  const submit = () => fireEvent.click(within(dialog()).getByRole('button', { name: t.actions.add }))

  it('files with every quest helper on unless changed', async () => {
    const { engine } = await openSheet()

    fireEvent.input(title(), { target: { value: 'A new quest' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: t.helpers.use('Commit Chai-n') }))
    fireEvent.click(within(dialog()).getByRole('button', { name: t.helpers.use('Tea-DD') }))
    submit()

    await waitFor(() => expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ helpers: ['mocha-mockup', 'chai-pter', 'tea-cide'] })))
  })

  it('opens with ⌘N too', async () => {
    await open()

    key('n', { metaKey: true })

    await waitFor(() => expect(dialog()).toBeTruthy())
  })

  it('shows a required title as soon as the field is left', async () => {
    await openSheet()

    fireEvent.blur(title())

    await waitFor(() => expect(within(dialog()).getByText(t.form.titleRequired)).toBeTruthy())
    expect(title().getAttribute('aria-invalid')).toBe('true')
  })

  it('leaves the button enabled, and pressing it shows every error and saves nothing', async () => {
    const { engine } = await openSheet({}, projectView(KEY, { activeSaga: 'The saga', activeSagaId: 'saga' }))
    const button = within(dialog()).getByRole('button', { name: t.actions.add }) as HTMLButtonElement

    expect(button.disabled).toBe(false)
    submit()

    await waitFor(() => expect(within(dialog()).getByText(t.form.titleRequired)).toBeTruthy())
    expect(within(dialog()).getByText(t.form.pickPart)).toBeTruthy()
    expect(engine.fileQuest).not.toHaveBeenCalled()
  })

  it('with an active saga, waits for Part of to be answered', async () => {
    const { engine } = await openSheet({}, projectView(KEY, { activeSaga: 'The saga', activeSagaId: 'saga' }))
    fireEvent.input(title(), { target: { value: 'New one' } })

    submit()
    await waitFor(() => expect(within(dialog()).getByText(t.form.pickPart)).toBeTruthy())
    expect(engine.fileQuest).not.toHaveBeenCalled()

    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    submit()
    await waitFor(() => expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ parent: { kind: 'task', id: 'saga' } })))
  })

  it('New saga makes its title required', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'New one' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.inSaga }))
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: t.form.newSaga }))

    submit()

    await waitFor(() => expect(within(dialog()).getByText(t.form.sagaRequired)).toBeTruthy())
    expect(engine.fileQuest).not.toHaveBeenCalled()
  })

  it('On its own hides the sagas and says how to join one; In a saga brings back what was ticked', async () => {
    const { engine } = await openSheet()
    const radio = (name: string) => within(dialog()).getByRole('radio', { name }) as HTMLInputElement
    const sagas = () => dialog().querySelector<HTMLFieldSetElement>('.saga-picks')!

    expect([radio(t.form.alone).checked, radio(t.form.inSaga).checked]).toEqual([true, false])
    expect(sagas().hidden).toBe(true)
    expect(within(dialog()).getByText(t.form.aloneHint)).toBeTruthy()
    fireEvent.click(radio(t.form.inSaga))
    expect(within(dialog()).getByRole('group', { name: t.form.sagas })).toBe(sagas())
    // Only sagas are ticks, with how far along each is; a quest without
    // chapters waits in the select.
    expect(within(sagas()).getAllByRole('checkbox').map(box => box.closest('label')!.textContent)).toEqual([`The saga0 of 1 ${t.form.chaptersDone}`, t.form.newSaga])
    expect(within(dialog()).queryByRole('checkbox', { name: /Second quest/ })).toBe(null)
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    fireEvent.click(radio(t.form.alone))
    expect(sagas().hidden).toBe(true)
    fireEvent.click(radio(t.form.inSaga))
    expect((within(dialog()).getByRole('checkbox', { name: /The saga/ }) as HTMLInputElement).checked).toBe(true)
    fireEvent.input(title(), { target: { value: 'New one' } })
    submit()

    await waitFor(() => expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ parent: { kind: 'task', id: 'saga' } })))
  })

  it('In a saga with nothing ticked asks for a saga, and puts focus on the first one', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'New one' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.inSaga }))

    fireEvent.click(within(dialog()).getByRole('button', { name: t.actions.add }))

    const first = within(dialog()).getByRole('checkbox', { name: /The saga/ })
    await waitFor(() => expect(document.activeElement).toBe(first))
    const group = within(dialog()).getByRole('group', { name: t.form.sagas })
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe(t.form.pickPart)
    expect(engine.fileQuest).not.toHaveBeenCalled()
  })

  it('a quest picked from the select becomes a saga holding the new one, beside a saga ticked', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'Sign in' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.inSaga }))
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    expect(within(dialog()).getByText(t.form.shareHint)).toBeTruthy()

    fireEvent.change(within(dialog()).getByRole('combobox', { name: t.form.fromQuest }), { target: { value: 'second' } })
    expect(within(dialog()).getByText(t.form.sharedHint(2))).toBeTruthy()
    submit()

    await waitFor(() => expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ parent: { kind: 'several', ids: ['saga', 'second'], title: null } })))
  })

  it('under two sagas asks for one set of criteria or a set each, and files a box for each saga', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'Sign in' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.inSaga }))
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    expect(within(dialog()).queryByRole('radio', { name: t.form.criteriaEach })).toBe(null)

    fireEvent.change(within(dialog()).getByRole('combobox', { name: t.form.fromQuest }), { target: { value: 'second' } })
    expect((within(dialog()).getByRole('radio', { name: t.form.criteriaOne }) as HTMLInputElement).checked).toBe(true)
    fireEvent.input(within(dialog()).getByLabelText(t.form.criteria), { target: { value: 'Tests pass' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.criteriaEach }))
    // Each box starts from what was written for all of them.
    const users = within(dialog()).getByLabelText(t.form.criteriaFor('The saga')) as HTMLTextAreaElement
    expect(users.value).toBe('Tests pass')
    expect(within(dialog()).queryByLabelText(t.form.criteria)).toBe(null)
    fireEvent.input(users, { target: { value: 'Users land on home' } })
    fireEvent.input(within(dialog()).getByLabelText(t.form.criteriaFor('Second quest')), { target: { value: 'Admins land on the dashboard' } })
    submit()

    await waitFor(() =>
      expect(engine.fileQuest).toHaveBeenCalledWith(
        KEY,
        expect.objectContaining({ parent: { kind: 'several', ids: ['saga', 'second'], title: null }, criteria: [], criteriaByParent: { saga: ['Users land on home'], second: ['Admins land on the dashboard'] } }),
      ),
    )
    expect(screen.getByText(t.edit.queued('Sign in', 'Mid', 'The saga and Second quest'))).toBeTruthy()
  })

  it('a new saga ticked with another gets its own box, named once it has a title', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'Sign in' } })
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.inSaga }))
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    fireEvent.click(within(dialog()).getByRole('checkbox', { name: t.form.newSaga }))
    fireEvent.click(within(dialog()).getByRole('radio', { name: t.form.criteriaEach }))
    expect(within(dialog()).getByLabelText(t.form.criteriaFor(t.form.newSagaName))).toBeTruthy()
    fireEvent.input(within(dialog()).getByLabelText(`${t.form.sagaTitle} *`), { target: { value: 'Admins' } })
    fireEvent.input(within(dialog()).getByLabelText(t.form.criteriaFor('Admins')), { target: { value: 'Admins see the log' } })
    submit()

    await waitFor(() =>
      expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ parent: { kind: 'several', ids: ['saga'], title: 'Admins' }, criteriaByParent: { saga: [], new: ['Admins see the log'] } })),
    )
  })

  it('files the quest, closes, and says so', async () => {
    const { engine } = await openSheet()
    fireEvent.input(title(), { target: { value: 'New one' } })

    submit()

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    expect(engine.fileQuest).toHaveBeenCalledWith(KEY, expect.objectContaining({ title: 'New one', priority: 'mid', difficulty: 'medium', parent: { kind: 'none' } }))
    expect(screen.getByText(t.edit.queued('New one', 'Mid', null))).toBeTruthy()
  })

  it('adds a child quest using the plus inside a newly filed quest card', async () => {
    const parent = quest({ id: 'filed-parent', title: 'New one' })
    const child = quest({ id: 'child', title: 'First chapter', parents: [{ id: parent.id, title: parent.title }] })
    const fileQuest = vi.fn<EngineApi['fileQuest']>()
      .mockResolvedValueOnce({ ok: true, data: projectView(KEY, { ready: [{ kind: 'quest', quest: parent }] }) })
      .mockResolvedValueOnce({ ok: true, data: projectView(KEY, {
        ready: [{ kind: 'saga', quest: parent, chapters: [child], progress: { done: 0, total: 1, current: 0, blocked: 0 }, hasStar: false, shared: [] }],
      }) })
    await openSheet({ fileQuest })
    fireEvent.input(title(), { target: { value: parent.title } })
    submit()

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    const add = screen.getByRole('button', { name: t.actions.addChildTo(parent.title) })
    // It says what it adds, rather than a bare plus beside the priority.
    expect(add.textContent?.trim()).toBe(t.actions.addChild)
    expect(add.closest('.qrow')?.querySelector('.qc-title')?.textContent).toBe(parent.title)
    fireEvent.click(add)
    // A quest without chapters yet is picked in the select, to become a saga.
    const pickedParent = await within(dialog()).findByRole('combobox', { name: t.form.fromQuest }) as HTMLSelectElement
    expect(pickedParent.value).toBe(parent.id)
    fireEvent.input(title(), { target: { value: child.title } })
    submit()

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
    await waitFor(() => expect(document.querySelector('.qrow.child .qc-title')?.textContent).toBe(child.title))
    expect(fileQuest).toHaveBeenNthCalledWith(2, KEY, expect.objectContaining({ title: child.title, parent: { kind: 'task', id: parent.id } }))
    expect(screen.getByText(t.edit.queued(child.title, 'Mid', parent.title))).toBeTruthy()
    // With a chapter it is a saga, and its button says so.
    expect(screen.getByRole('button', { name: t.actions.addChapterTo(parent.title) }).closest('.qrow')).toBeTruthy()
    expect(screen.queryByRole('button', { name: t.actions.addChildTo(child.title) })).toBe(null)
  })

  it('stays open and shows the failure when the save fails', async () => {
    await openSheet({ fileQuest: async () => ({ ok: false, error: { message: 'That saga is no longer open. Pick again.' } }) })
    fireEvent.input(title(), { target: { value: 'New one' } })

    submit()

    await waitFor(() => expect(within(dialog()).getByRole('alert').textContent).toContain('That saga is no longer open.'))
    expect((title() as HTMLInputElement).value).toBe('New one')
  })

  it('shows a loading line, then a way back, when the choices fail', async () => {
    await openSheet({ readChoices: async () => ({ ok: false, error: { message: 'Could not read.' } }) })

    expect(within(dialog()).getByRole('alert').textContent).toContain('Could not read.')
  })

  it('Esc cancels', async () => {
    await openSheet()

    key('Escape')

    await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
  })
})

describe('Seal…', () => {
  const openSeal = async (over: Partial<EngineApi> = {}) => {
    const opened = await open(over)
    fireEvent.click(screen.getByRole('button', { name: t.actions.seal }))
    await waitFor(() => expect(within(dialog()).getByText(t.form.sealAsk('First quest'))).toBeTruthy())

    return opened
  }
  const submit = () => fireEvent.click(within(dialog()).getByRole('button', { name: t.actions.sealIt }))

  it('lists only what it may wait for, and seals with the pick', async () => {
    const { engine } = await openSeal()

    fireEvent.click(await within(dialog()).findByRole('radio', { name: 'Second quest' }))
    submit()

    await waitFor(() => expect(engine.sealQuest).toHaveBeenCalledWith(KEY, 'first', { waitFor: 'second' }))
    expect(within(document.body).queryAllByRole('radio', { name: 'The saga' })).toEqual([])
  })

  it('seals with a reason', async () => {
    const { engine } = await openSeal()

    fireEvent.input(within(dialog()).getByLabelText(t.form.reason), { target: { value: 'waiting for the clinic' } })
    submit()

    await waitFor(() => expect(engine.sealQuest).toHaveBeenCalledWith(KEY, 'first', { reason: 'waiting for the clinic' }))
  })

  it('wants one or the other', async () => {
    const { engine } = await openSeal()

    submit()

    await waitFor(() => expect(within(dialog()).getByText(t.form.sealRequired)).toBeTruthy())
    expect(engine.sealQuest).not.toHaveBeenCalled()
  })

  it('a filter with no match says what to try', async () => {
    await openSeal()

    fireEvent.input(await within(dialog()).findByLabelText(t.form.filter), { target: { value: 'zzz' } })

    await waitFor(() => expect(within(dialog()).getByText(t.form.noFilterMatch)).toBeTruthy())
  })

  it('Unseal shows on a sealed quest', async () => {
    const view = projectView(KEY, { sealedCount: 1, sealed: [{ kind: 'quest', quest: quest({ id: 's', title: 'Stuck', sealedBecause: 'later' }) }] })
    const { engine } = await open({}, view)

    fireEvent.click(screen.getByRole('button', { name: t.actions.unseal }))

    expect(engine.unsealQuest).toHaveBeenCalledWith(KEY, 's')
  })
})

describe('Part of…', () => {
  const openMove = async (over: Partial<EngineApi> = {}) => {
    const opened = await open(over)
    fireEvent.click(screen.getByRole('button', { name: t.actions.partOf }))
    await within(dialog()).findByRole('checkbox', { name: /The saga/ })

    return opened
  }
  const submit = () => fireEvent.click(within(dialog()).getByRole('button', { name: t.actions.move }))

  it('asks first, saying what stays the same', async () => {
    const { engine } = await openMove()

    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))

    await waitFor(() => expect(within(dialog()).getByText(t.form.moveLine('First quest', 'The saga'))).toBeTruthy())
    expect(engine.moveQuest).not.toHaveBeenCalled()

    submit()
    await waitFor(() => expect(engine.moveQuest).toHaveBeenCalledWith(KEY, 'first', ['saga']))
  })

  it('wants a pick', async () => {
    const { engine } = await openMove()

    submit()

    await waitFor(() => expect(within(dialog()).getByText(t.form.pickMove)).toBeTruthy())
    expect(engine.moveQuest).not.toHaveBeenCalled()
  })

  it('a refused move shows the sentence and stays open', async () => {
    await openMove({ moveQuest: async () => ({ ok: false, error: { message: "First quest has chapters of its own, so it can't be part of another saga." } }) })

    fireEvent.click(within(dialog()).getByRole('checkbox', { name: /The saga/ }))
    submit()

    await waitFor(() => expect(within(dialog()).getByText("First quest has chapters of its own, so it can't be part of another saga.")).toBeTruthy())
  })
})

describe('Remove…', () => {
  it('a saga asks first, saying what happens to its chapters', async () => {
    const { engine } = await open()
    fireEvent.click(screen.getByText('The saga'))
    await waitFor(() => expect(document.querySelector('.detail .title-btn')?.textContent).toBe('The saga'))

    fireEvent.click(screen.getByRole('button', { name: t.actions.remove }))

    await waitFor(() => expect(within(dialog()).getByText(t.form.removeLine(1))).toBeTruthy())
    expect(engine.removeQuest).not.toHaveBeenCalled()

    fireEvent.click(within(dialog()).getByRole('button', { name: t.actions.removeIt }))
    await waitFor(() => expect(engine.removeQuest).toHaveBeenCalledWith(KEY, 'saga'))
  })
})

describe('the detail pane', () => {
  it('changes the title on click, and refuses a blank one', async () => {
    const { engine } = await open()

    fireEvent.click(screen.getByRole('button', { name: t.actions.editTitle('First quest') }))
    const box = within(document.querySelector('.detail') as HTMLElement).getByLabelText(`${t.form.title} *`)
    fireEvent.input(box, { target: { value: '   ' } })
    fireEvent.blur(box)
    await waitFor(() => expect(screen.getByText(t.form.titleRequired)).toBeTruthy())
    expect(engine.editQuest).not.toHaveBeenCalled()

    fireEvent.input(box, { target: { value: 'Better title' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(engine.editQuest).toHaveBeenCalledWith(KEY, 'first', { title: 'Better title' }))
  })

  it('a change on disk leaves a description being typed alone', async () => {
    let title = 'First quest'
    const { engine } = fakeEngine({ readProject: async () => ({ ok: true, data: projectView(KEY, { canStart: 1, ready: [{ kind: 'quest', quest: { ...FIRST, title } }] }) }) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })
    const box = screen.getByRole('textbox', { name: t.detail.description }) as HTMLTextAreaElement
    fireEvent.input(box, { target: { value: 'Half a thought' } })

    title = 'Renamed in a session'
    await act(() => workspace.refresh())

    expect(screen.getByRole('button', { name: t.actions.editTitle('Renamed in a session') })).toBeTruthy()
    expect((screen.getByRole('textbox', { name: t.detail.description }) as HTMLTextAreaElement).value).toBe('Half a thought')
  })

  it('saves the description when the field is left', async () => {
    const { engine } = await open()
    const box = screen.getByRole('textbox', { name: t.detail.description })

    fireEvent.input(box, { target: { value: 'Why it matters' } })
    fireEvent.blur(box)

    await waitFor(() => expect(engine.editQuest).toHaveBeenCalledWith(KEY, 'first', { description: 'Why it matters' }))
  })

  it('adds and removes a criterion', async () => {
    const view = projectView(KEY, { canStart: 1, ready: [{ kind: 'quest', quest: { ...FIRST, criteria: ['Old one'] } }] })
    const { engine } = await open({ editQuest: vi.fn(async () => ({ ok: true as const, data: view })) }, view)
    const box = screen.getByRole('textbox', { name: t.actions.addCriterion })

    fireEvent.input(box, { target: { value: 'New one' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await waitFor(() => expect(engine.editQuest).toHaveBeenCalledWith(KEY, 'first', { criteria: ['Old one', 'New one'] }))

    fireEvent.click(screen.getByRole('button', { name: t.actions.removeCriterion('Old one') }))
    await waitFor(() => expect(engine.editQuest).toHaveBeenLastCalledWith(KEY, 'first', { criteria: [] }))
  })

  it('makes a quest the active saga and turns it off', async () => {
    const { engine } = await open()
    fireEvent.click(screen.getByRole('button', { name: t.actions.makeSaga }))
    expect(engine.setActiveSaga).toHaveBeenCalledWith(KEY, 'first')
    cleanup()

    const again = await open({}, projectView(KEY, { canStart: 1, activeSaga: 'First quest', activeSagaId: 'first', ready: [{ kind: 'quest', quest: FIRST }] }))
    fireEvent.click(screen.getByRole('button', { name: t.actions.sagaOff }))
    expect(again.engine.setActiveSaga).toHaveBeenCalledWith(KEY, null)
  })

  it('no button reads Commit, Push, Merge or Pull, with the sheets open too', async () => {
    await open()
    fireEvent.click(screen.getAllByRole('button', { name: t.actions.newQuest })[0]!)
    await waitFor(() => expect(dialog()).toBeTruthy())

    const words = [...document.querySelectorAll('button:not(.helper-chip), a')].map(el => (el.textContent ?? '').toLowerCase())

    expect(words.filter(word => /\b(commit|push|merge|pull)\b/.test(word))).toEqual([])
  })
})

describe('helper chips', () => {
  const chip = (name: string) => screen.getByRole('button', { name: t.helpers.use(name) })
  const pressed = (name: string) => chip(name).getAttribute('aria-pressed')

  it('show what the quest has on', async () => {
    await open()

    expect([pressed('Commit Chai-n'), pressed('Mocha Mockup'), pressed('Chai-pter'), pressed('Tea-DD')]).toEqual(['false', 'false', 'false', 'true'])
  })

  it("a click saves the quest's helpers", async () => {
    const { engine } = await open()

    fireEvent.click(chip('Commit Chai-n'))

    await waitFor(() => expect(engine.editQuest).toHaveBeenCalledWith(KEY, 'first', { helpers: ['commit-chai-n', 'tea-dd'] }))
  })

  it('two quick clicks keep both', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>(resolve => (release = resolve))
    const { engine } = await open()
    engine.editQuest = vi.fn(async () => {
      await gate

      return { ok: true as const, data: BOARD }
    })

    fireEvent.click(chip('Commit Chai-n'))
    fireEvent.click(chip('Chai-pter'))
    release()

    await waitFor(() => expect(engine.editQuest).toHaveBeenLastCalledWith(KEY, 'first', { helpers: ['commit-chai-n', 'chai-pter', 'tea-dd'] }))
  })

  it('a finished save keeps the choice of a save still running', async () => {
    const releases: Array<() => void> = []
    const { engine } = await open()
    const withHelpers = (helpers: Array<'commit-chai-n' | 'chai-pter' | 'tea-dd'>) =>
      projectView(KEY, { ready: [{ kind: 'quest', quest: quest({ ...FIRST, helpers }) }, { kind: 'quest', quest: SECOND }, SAGA], canStart: 4 })
    const replies = [withHelpers(['commit-chai-n', 'tea-dd']), withHelpers(['commit-chai-n', 'chai-pter', 'tea-dd'])]
    engine.editQuest = vi.fn(() => {
      const reply = replies[releases.length]!

      return new Promise<Reply<ProjectView>>(resolve => releases.push(() => resolve({ ok: true as const, data: reply })))
    })

    fireEvent.click(chip('Commit Chai-n'))
    fireEvent.click(chip('Chai-pter'))
    await act(async () => releases[0]!())

    expect(pressed('Chai-pter')).toBe('true')
    await act(async () => releases[1]!())
    expect([pressed('Commit Chai-n'), pressed('Chai-pter')]).toEqual(['true', 'true'])
  })

  it('a failed save puts the chip back', async () => {
    await open({ editQuest: vi.fn(async () => ({ ok: false as const, error: { message: 'Could not save.' } })) })

    fireEvent.click(chip('Commit Chai-n'))

    await waitFor(() => expect(screen.getByText('Could not save.')).toBeTruthy())
    expect(pressed('Commit Chai-n')).toBe('false')
  })

  it('the quest in hand has them too', async () => {
    const { engine } = await open({}, projectView(KEY, { active: activeQuest({ id: 'held', title: 'In hand', helpers: ['tea-dd'] }) }))
    fireEvent.click(screen.getByRole('button', { name: t.detail.openActive('In hand') }))

    fireEvent.click(chip('Mocha Mockup'))

    await waitFor(() => expect(engine.editQuest).toHaveBeenCalledWith(KEY, 'held', { helpers: ['mocha-mockup', 'tea-dd'] }))
  })
})
