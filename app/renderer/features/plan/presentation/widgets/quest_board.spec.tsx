// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PlanLanes, PlanQuest, PlanStatus } from '../../../../../shared/plan'
import { t } from '../../../../l10n/en'
import { boardOf, DONE_SHOWN, FOLD_ORDER } from '../../domain/plan_board'
import { planQuest, planRealm } from '../../test_fixtures'
import { QuestBoard } from './quest_board'

afterEach(cleanup)

const some = (count: number, status: PlanStatus, over: Partial<PlanQuest> = {}) => Array.from({ length: count }, (_, at) => planQuest({ id: `${status}-${at + 1}`, title: `${status} ${at + 1}`, status, order: at, ...over }))
const HERE = 'a-000001'

type Shown = { realms: ReturnType<typeof planRealm>[]; lanes?: PlanLanes } & Partial<Pick<Parameters<typeof QuestBoard>[0], 'isDoneOpen' | 'isNarrowed' | 'opened' | 'onDoneOpen'>>
const draw = ({ realms, lanes = 'none', ...over }: Shown) => {
  const cards = realms.flatMap(realm => realm.quests.map(quest => ({ quest, realm })))

  return render(
    <QuestBoard
      lanes={boardOf(cards, lanes, t.plan.noSaga, p => p)}
      ctx={{ openRealm: HERE, active: 0, wipLimit: null }}
      isBusy={false}
      foldOrder={FOLD_ORDER}
      isDoneOpen={false}
      isNarrowed={false}
      onDoneOpen={() => {}}
      onFoldOrder={() => {}}
      onMove={() => {}}
      onRefused={() => {}}
      onInspect={() => {}}
      onOpenRealm={() => {}}
      opened={null}
      {...over}
    />,
  )
}
const column = (status: PlanStatus) => document.querySelector<HTMLElement>(`.pl-col[data-status="${status}"]`)!
const titles = (inside: HTMLElement) => [...inside.querySelectorAll('.pl-card-title')].map(title => title.textContent)
const button = () => screen.queryByRole('button', { name: new RegExp(`^Show .*${t.plan.doneQuests}$`) })

describe('the Done column', () => {
  it('shows its first twelve and how many there are, while every other column shows all it has', () => {
    draw({ realms: [planRealm(HERE, [...some(20, 'ready'), ...some(15, 'done')])] })
    expect(titles(column('done'))).toEqual(Array.from({ length: DONE_SHOWN }, (_, at) => `done ${at + 1}`))
    expect(within(column('done')).getByRole('button', { name: t.few.allOf(15, t.plan.doneQuests) })).toBe(button())
    expect(titles(column('ready'))).toHaveLength(20)
  })

  it('has no button for twelve or fewer', () => {
    draw({ realms: [planRealm(HERE, some(DONE_SHOWN, 'done'))] })
    expect(titles(column('done'))).toHaveLength(DONE_SHOWN)
    expect(button()).toBeNull()
  })

  it('asks to be opened, shows every one, and then asks to be folded', () => {
    const onDoneOpen = vi.fn()
    const realms = [planRealm(HERE, some(15, 'done'))]
    draw({ realms, onDoneOpen })
    fireEvent.click(button()!)
    cleanup()
    draw({ realms, onDoneOpen, isDoneOpen: true })
    expect(titles(column('done'))).toHaveLength(15)
    fireEvent.click(button()!)
    expect(onDoneOpen.mock.calls).toEqual([[true], [false]])
  })

  it.each([false, true])('shows every match of a search, with nothing to fold (opened before: %s)', isDoneOpen => {
    draw({ realms: [planRealm(HERE, some(15, 'done'))], isNarrowed: true, isDoneOpen })
    expect(titles(column('done'))).toHaveLength(15)
    expect(button()).toBeNull()
  })

  it('always shows the quest whose plan is open, and has no button when that was the last one', () => {
    const opened = { realm: HERE, id: 'done-13' }
    draw({ realms: [planRealm(HERE, some(15, 'done'))], opened })
    expect(titles(column('done')).slice(DONE_SHOWN)).toEqual(['done 13'])
    expect(button()).not.toBeNull()
    cleanup()
    draw({ realms: [planRealm(HERE, some(13, 'done'))], opened })
    expect(titles(column('done'))).toHaveLength(13)
    expect(button()).toBeNull()
  })

  // An old quest's id is made from when it was added and its title, so two realms can hold the same one.
  it('shows the quest whose plan is open, not another realm’s with the same id', () => {
    const twin = (title: string) => planQuest({ id: 'twin', title, status: 'done', order: 20 })
    draw({ realms: [planRealm(HERE, [...some(DONE_SHOWN, 'done'), twin('Here')]), planRealm('b-000002', [twin('There')])], opened: { realm: 'b-000002', id: 'twin' } })
    expect(titles(column('done')).slice(DONE_SHOWN)).toEqual(['There'])
  })

  it('folds in each swimlane by itself, and its button names its own lane’s list', () => {
    draw({ lanes: 'priority', realms: [planRealm(HERE, [...some(14, 'done', { priority: 'high' }), ...some(13, 'done', { priority: 'low' }).map(quest => ({ ...quest, id: `low-${quest.id}` })), planQuest({ id: 'one', status: 'done', priority: 'mid' })])] })
    const buttons = screen.getAllByRole('button', { name: new RegExp(`^Show .*${t.plan.doneQuests}$`) })
    expect(buttons.map(each => each.textContent)).toEqual(['Show all 14', 'Show all 13'])
    for (const each of buttons) expect(document.getElementById(each.getAttribute('aria-controls')!)).toBe(each.closest('.pl-col')!.querySelector('.pl-cards'))
  })
})
