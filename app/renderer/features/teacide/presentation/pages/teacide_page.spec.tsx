// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { EngineApi } from '../../../../../shared/engine_api'
import type { TeacideView } from '../../../../../shared/teacide'
import { App } from '../../../../app/app'
import { t } from '../../../../l10n/en'
import { fakeEngine } from '../../../../test_support'
import { createWorkspace } from '../../../workspace/state_management/workspace_store'
import { audit, evidence, finding } from '../../test_fixtures'

const REALM = 'a-000001'
const view = (over: Partial<TeacideView> = {}): TeacideView => ({ tray: [], audits: [], running: false, setAside: null, filed: {}, ...over })
const reading = (data: TeacideView) => vi.fn(async () => ({ ok: true as const, data }))

const open = async (over: Partial<EngineApi> = {}) => {
  window.location.hash = '#/guild/tea-cide'
  const faked = fakeEngine(over)
  const workspace = createWorkspace(faked.engine)
  await act(async () => {
    render(<App workspace={workspace} engine={faked.engine} />)
    await workspace.start()
  })
  await screen.findByRole('button', { name: t.teacide.run('quick') })

  return faked
}
const press = (name: string | RegExp) => act(() => void fireEvent.click(screen.getByRole('button', { name })))

afterEach(cleanup)

describe('the Tea-cide workspace', () => {
  it('names itself with a way back while its read is loading or failed', async () => {
    window.location.hash = '#/guild/tea-cide'
    const { engine } = fakeEngine({ readTeacide: vi.fn(async () => ({ ok: false as const, error: { message: 'The realm could not be read.' } })) })
    const workspace = createWorkspace(engine)
    await act(async () => {
      render(<App workspace={workspace} engine={engine} />)
      await workspace.start()
    })

    const title = await screen.findByRole('heading', { level: 1, name: t.teacide.title })
    const header = title.closest('header')!
    expect(within(header).getByRole('link', { name: new RegExp(t.teacide.back) }).getAttribute('href')).toBe('#/guild')
    await screen.findByText('The realm could not be read.')
  })

  it('opens from the Guild Hall, says nothing becomes a quest unasked, and waits for screenshots', async () => {
    await open()

    expect(screen.getByRole('heading', { level: 1, name: t.teacide.title })).toBeTruthy()
    expect(screen.getByText(/Nothing becomes a quest until you approve it/)).toBeTruthy()
    const back = within(document.querySelector('header.page-h') as HTMLElement).getByRole('link', { name: t.teacide.back })
    expect(back.getAttribute('href')).toBe('#/guild')
    expect(back.parentElement!.firstElementChild).toBe(back)
    expect(screen.getByText(t.teacide.line('a'))).toBeTruthy()
    expect(document.querySelector('header.page-h .page-h-meta')!.textContent).toBe(`${t.guild.roles['tea-cide']} ${t.guild.states.idle}`)
    expect(document.querySelector('.tc-stage .portrait')).not.toBeNull()
    expect(screen.getByText(t.teacide.noScreens)).toBeTruthy()
    expect(screen.getByRole('heading', { name: t.teacide.readyTitle('quick') })).toBeTruthy()
    expect(screen.getByText(t.teacide.readyShots([]))).toBeTruthy()
  })

  it('needs a screenshot before it runs', async () => {
    const { engine } = await open()
    await press(t.teacide.run('quick'))

    expect(screen.getByText(t.teacide.evidenceRequired)).toBeTruthy()
    expect(engine.runTeacideAudit).not.toHaveBeenCalled()
  })

  it('runs an audit on the ticked screenshots with the mode, area and perspectives picked', async () => {
    const shot = evidence()
    let finish: () => void = () => {}
    const runTeacideAudit = vi.fn(() => new Promise<{ ok: true; data: ReturnType<typeof audit> }>(done => (finish = () => done({ ok: true, data: audit() }))))
    const { engine, tellAuditing } = await open({ readTeacide: reading(view({ tray: [shot, evidence({ id: 'e-test0002', label: 'Night', path: `attachments/${'b'.repeat(64)}.png` })] })), runTeacideAudit })
    await act(() => void fireEvent.click(screen.getByRole('checkbox', { name: t.teacide.useShot('Night') })))
    await press(t.teacide.modes.critique)
    await act(() => void fireEvent.input(screen.getByLabelText(t.teacide.area), { target: { value: '  The toolbar  ' } }))
    await press(t.teacide.perspectiveNames.accessibility)
    expect(screen.getByText(t.teacide.readyShots(['Notes page']))).toBeTruthy()
    await press(t.teacide.run('critique'))

    expect(runTeacideAudit).toHaveBeenCalledWith(REALM, { mode: 'critique', area: 'The toolbar', perspectives: ['accessibility'], evidence: [shot.id] })
    await act(() => tellAuditing({ key: REALM, doing: { kind: 'reading', target: 'notes.png' }, steps: 1, done: false }))
    expect(screen.getByText(t.guild.doing('reading', 'notes.png'))).toBeTruthy()
    expect(screen.getByRole('heading', { name: t.teacide.runningTitle(1) })).toBeTruthy()
    expect(screen.getByText(t.teacide.locked)).toBeTruthy()
    await press(t.teacide.stop)
    expect(engine.stopTeacideAudit).toHaveBeenCalledWith(REALM)
    await act(async () => finish())
    await waitFor(() => expect(screen.getByRole('button', { name: t.teacide.run('critique') })).toBeTruthy())
  })

  it('shows each finding in three parts first, the rest a press away', async () => {
    await open({ readTeacide: reading(view({ audits: [audit()] })) })
    const card = screen.getByRole('region', { name: 'Save button reads as disabled' })

    expect(within(card).getByText('The Save button is grey on grey.')).toBeTruthy()
    expect(within(card).getByText('People wait for an autosave that never comes.')).toBeTruthy()
    expect(within(card).getByText('Give Save the primary colour.')).toBeTruthy()
    expect(within(card).queryByText('Save uses the primary colour in day and night themes.')).toBeNull()
    expect(within(card).getByText(t.teacide.placeLine('Notes, note editor toolbar', ['E1']))).toBeTruthy()
    await act(() => void fireEvent.click(within(card).getByRole('button', { name: new RegExp(t.teacide.more) })))
    expect(within(card).getByText('Save uses the primary colour in day and night themes.')).toBeTruthy()
    expect(within(card).getByText('Drop the button and autosave')).toBeTruthy()
  })

  it('records a decision and reads the audits back', async () => {
    const { engine } = await open({ readTeacide: reading(view({ audits: [audit()] })) })
    await press(t.teacide.decisions.approved)

    expect(engine.decideTeacideFinding).toHaveBeenCalledWith(REALM, 'f-test0001', 'approved')
    await waitFor(() => expect(engine.readTeacide).toHaveBeenCalledTimes(2))
  })

  it('lists findings most severe first and decides the shown one from the keyboard', async () => {
    const low = finding({ id: 'f-test0002', title: 'Labels are faint', severity: 'low' })
    const { engine } = await open({ readTeacide: reading(view({ audits: [audit({ findings: [low, finding()] })] })) })
    const rows = within(screen.getByRole('list', { name: t.teacide.listLabel })).getAllByRole('button')

    expect(rows.map(row => row.textContent)).toEqual([expect.stringContaining('Save button reads as disabled'), expect.stringContaining('Labels are faint')])
    await act(() => void fireEvent.keyDown(window, { key: 'ArrowDown' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Labels are faint' })).toBeTruthy()
    await act(async () => void fireEvent.keyDown(window, { key: 'x' }))
    expect(engine.decideTeacideFinding).toHaveBeenCalledWith(REALM, 'f-test0002', 'dismissed')
  })

  it('lists past audits in History with where their findings stand', async () => {
    const older = audit({ id: 'a-test0002', outcome: 'stopped', error: 'You stopped Tea-cide.', findings: [], finished: '2026-11-30T09:00:00Z' })
    await open({ readTeacide: reading(view({ audits: [audit(), older] })) })
    await act(() => void fireEvent.click(within(screen.getByRole('group', { name: t.teacide.tabsLabel })).getByRole('button', { name: t.teacide.historyTab(2) })))

    expect(screen.getByText(t.teacide.historyCount(1, 'open'))).toBeTruthy()
    expect(screen.getByText(t.teacide.historyStopped)).toBeTruthy()
    await press(t.teacide.showAudit(t.teacide.auditOf('quick', older.finished)))
    expect(screen.getByRole('heading', { name: t.teacide.stoppedTitle })).toBeTruthy()
  })

  it('sends approved findings to BrewQuest and opens the note', async () => {
    const { engine } = await open({ readTeacide: reading(view({ audits: [audit({ findings: [finding({ status: 'approved', decided: '2026-12-01T10:05:00Z' })] })] })) })
    expect(screen.getByRole('button', { name: t.teacide.decisions.open })).toBeTruthy()
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: t.teacide.send(1) })))

    expect(engine.sendTeacideFindings).toHaveBeenCalledWith(REALM)
    await waitFor(() => expect(window.location.hash).toBe('#/notes'))
  })

  it('says why an audit failed and offers to run it again', async () => {
    const { engine } = await open({ readTeacide: reading(view({ audits: [audit({ outcome: 'failed', error: 'Tea-cide’s answer didn’t read.', findings: [] })] })) })

    expect(screen.getByRole('alert').textContent).toBe('Tea-cide’s answer didn’t read.')
    await press(t.teacide.retry)
    expect(engine.runTeacideAudit).toHaveBeenCalledWith(REALM, { mode: 'quick', area: 'The notes editor', perspectives: ['first-time'], evidence: ['e-test0001'] })
  })

  it('takes a pasted screenshot into the tray', async () => {
    const { engine } = await open()
    const file = new File([new Uint8Array([1, 2, 3])], 'image.png', { type: 'image/png' })
    await act(async () => void fireEvent.paste(document.body, { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }] } }))

    await waitFor(() => expect(engine.addTeacideEvidence).toHaveBeenCalledWith(REALM, { upload: { name: 'pasted.png', type: 'image/png', bytes: new Uint8Array([1, 2, 3]) }, label: t.teacide.pasted, source: 'paste' }))
  })

  it('refuses a file that is not a picture before sending it anywhere', async () => {
    const { engine } = await open()
    const input = document.querySelector<HTMLInputElement>('.tc-tray input[type="file"]')!
    await act(() => void fireEvent.change(input, { target: { files: [new File(['%PDF'], 'plan.pdf', { type: 'application/pdf' })] } }))

    expect(screen.getByText(t.teacide.notImage)).toBeTruthy()
    expect(engine.addTeacideEvidence).not.toHaveBeenCalled()
  })

  it('captures the window from the View menu into the realm’s tray', async () => {
    const { engine, tellMenu } = await open()
    await act(async () => tellMenu({ kind: 'captureTeacide' }))

    await waitFor(() => expect(engine.captureTeacide).toHaveBeenCalledWith(REALM, t.teacide.captureLabel(t.nav.guild)))
    // On Tea-cide's own page the tray is read again and no toast sits over the panes.
    await waitFor(() => expect(engine.readTeacide).toHaveBeenCalledTimes(2))
    expect(screen.queryByText(t.teacide.captured('Notes page'))).toBeNull()
  })

  // What Tea-cide's own audit of this page found, refined.
  it('puts Dismiss beside Reject, Investigate further as a link, and says what the pointed choice does', async () => {
    const { engine } = await open({ readTeacide: reading(view({ audits: [audit()] })) })
    const card = screen.getByRole('region', { name: 'Save button reads as disabled' })
    const bar = within(card).getByRole('group', { name: t.teacide.decisionsLabel('Save button reads as disabled') })

    expect(within(bar).getAllByRole('button').map(b => b.textContent)).toEqual(['Approve A', 'Reject R', 'Dismiss X', 'Defer D', t.teacide.decisions.investigate])
    expect(within(bar).getByText(t.teacide.keysHint)).toBeTruthy()
    await act(() => void fireEvent.focus(within(bar).getByRole('button', { name: /Dismiss/ })))
    expect(within(bar).getByText(t.teacide.decisionMeanings.dismissed)).toBeTruthy()
    await act(() => void fireEvent.mouseEnter(within(bar).getByRole('button', { name: /Reject/ })))
    expect(within(bar).getByText(t.teacide.decisionMeanings.rejected)).toBeTruthy()
    await act(() => void fireEvent.mouseLeave(within(bar).getByRole('button', { name: /Reject/ })))
    expect(within(bar).getByText(t.teacide.keysHint)).toBeTruthy()
    await act(async () => void fireEvent.click(within(bar).getByRole('button', { name: t.teacide.decisions.investigate })))
    expect(engine.decideTeacideFinding).toHaveBeenCalledWith(REALM, 'f-test0001', 'investigate')
  })

  it('leads a finding with its title and tags, confidence among them, and keeps its id in More detail', async () => {
    await open({ readTeacide: reading(view({ audits: [audit()] })) })
    const card = screen.getByRole('region', { name: 'Save button reads as disabled' })

    expect(within(card).getByText(t.teacide.confidences.medium)).toBeTruthy()
    expect(within(card).queryByText('f-test0001')).toBeNull()
    await act(() => void fireEvent.click(within(card).getByRole('button', { name: new RegExp(t.teacide.more) })))
    expect(within(card).getByText('f-test0001')).toBeTruthy()
  })

  it('makes Send the loud button once something is approved, and Start the quiet one while findings wait', async () => {
    await open({ readTeacide: reading(view({ audits: [audit()] })) })

    expect(screen.getByRole('button', { name: t.teacide.run('quick') }).className).toBe('btn')
    expect(screen.getByRole('button', { name: t.teacide.send(0) }).className).toBe('btn')
    cleanup()
    await open({ readTeacide: reading(view({ audits: [audit({ findings: [finding({ status: 'approved', decided: '2026-12-01T10:05:00Z' })] })] })) })
    expect(screen.getByRole('button', { name: t.teacide.send(1) }).className).toBe('btn primary')
  })

  it('shows the quest a sent finding became, or that it is not filed yet', async () => {
    const sent = finding({ status: 'sent', decided: '2026-12-01T10:05:00Z', note: { id: 'n-1', title: 'Tea-cide findings for alpha' } })
    await open({ readTeacide: reading(view({ audits: [audit({ findings: [sent] })] })) })
    expect(screen.getByText(t.teacide.notFiledYet)).toBeTruthy()
    cleanup()
    await open({ readTeacide: reading(view({ audits: [audit({ findings: [sent] })], filed: { [sent.id]: [{ id: 't-12', title: 'Give Save the primary colour', state: 'queued' }] } })) })
    expect(screen.getByText(t.teacide.questLine('t-12', 'Give Save the primary colour', 'queued'))).toBeTruthy()
  })

  // Cases Tea-DD found missing when it reviewed these tests.
  it('shows a clean audit as done and empty, with the verdict and what it held back', async () => {
    await open({ readTeacide: reading(view({ audits: [audit({ findings: [], summary: 'Nothing a person would trip on.', held: 1 })] })) })

    expect(screen.getByRole('heading', { name: t.teacide.nothingFound })).toBeTruthy()
    expect(screen.getByText('Nothing a person would trip on.')).toBeTruthy()
    expect(screen.getByText(t.teacide.held(1))).toBeTruthy()
    expect(screen.getByText(t.teacide.nothingFoundLine)).toBeTruthy()
  })

  it('says the audits file was set aside', async () => {
    await open({ readTeacide: reading(view({ setAside: 'Set aside as x.json; a new one started.' })) })

    expect(screen.getByText('Set aside as x.json; a new one started.')).toBeTruthy()
  })

  it('marks a guess and a preference apart from a confirmed defect', async () => {
    const guess = finding({ id: 'f-test0002', title: 'Saving may be slow', kind: 'hypothesis', verification: 'unseen', evidence: [] })
    const taste = finding({ id: 'f-test0003', title: 'Rounder corners', kind: 'preference', severity: 'low' })
    const defect = finding({ id: 'f-test0004', title: 'Save never saves', kind: 'functional-defect', severity: 'high' })
    await open({ readTeacide: reading(view({ audits: [audit({ findings: [guess, taste, defect] })] })) })
    const rowOf = (title: string) => screen.getByRole('button', { name: new RegExp(title) })

    expect([rowOf('Saving may be slow'), rowOf('Rounder corners'), rowOf('Save never saves')].map(row => row.querySelector('.tc-kind')!.className)).toEqual([
      expect.stringContaining('guess'),
      expect.stringContaining('view'),
      expect.stringContaining('sure'),
    ])
    await act(() => void fireEvent.click(rowOf('Saving may be slow')))
    expect(within(screen.getByRole('region', { name: 'Saving may be slow' })).getByText(t.teacide.unverified)).toBeTruthy()
  })
})
