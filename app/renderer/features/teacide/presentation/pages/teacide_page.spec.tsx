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
const view = (over: Partial<TeacideView> = {}): TeacideView => ({ tray: [], audits: [], running: false, setAside: null, ...over })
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
  it('opens from the Guild Hall, says nothing becomes a quest unasked, and waits for screenshots', async () => {
    await open()

    expect(screen.getByRole('heading', { level: 1, name: t.teacide.title })).toBeTruthy()
    expect(screen.getByText(/Nothing becomes a quest until you approve it/)).toBeTruthy()
    expect(screen.getByRole('link', { name: `‹ ${t.teacide.back}` }).getAttribute('href')).toBe('#/guild')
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
    expect(within(card).getByText(t.teacide.placeLine('Notes, note editor toolbar', ['E1'], 'medium'))).toBeTruthy()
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
    expect(await screen.findByText(t.teacide.captured('Notes page'))).toBeTruthy()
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
