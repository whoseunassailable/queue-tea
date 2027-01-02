// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { fakeEngine, HOARD } from '../../../../test_support'
import { HoardPage } from './hoard_page'

afterEach(cleanup)

// Each realm by its gold, in the order the record gives them.
const open = async (...gold: number[]) => {
  const realms = gold.map((each, at) => ({ key: `r-${at + 1}`, name: `Realm ${at + 1}`, victories: 0, gold: each }))
  const { engine } = fakeEngine({ readHoard: async () => ({ ok: true, data: { ...HOARD, realms } }) })
  await act(async () => void render(<HoardPage engine={engine} onOpenRealm={() => {}} />))
  await waitFor(() => expect(list()).not.toBeNull())
}
const list = () => document.getElementById('hoard-realms')!
const names = () => [...list().querySelectorAll('.bar-row > span:first-child')].map(row => row.textContent!.split(' · ')[0])
const bars = () => [...list().querySelectorAll<HTMLElement>('.track > span')].map(bar => bar.style.width)
const button = () => screen.queryByRole('button', { name: /^Show .*realms$/ })

describe('the gold of each realm', () => {
  it('leads with the richest, keeps those with as much in order, and folds the rest away past five', async () => {
    await open(0, 20, 0, 80, 0, 0, 0)
    expect(names()).toEqual(['Realm 4', 'Realm 2', 'Realm 1', 'Realm 3', 'Realm 5'])
    expect(button()!.textContent).toBe('Show all 7')
  })

  it('shows every one in place when asked, and folds them again', async () => {
    await open(0, 20, 0, 80, 0, 0, 0)
    fireEvent.click(button()!)
    expect(names()).toHaveLength(7)
    expect(document.getElementById(button()!.getAttribute('aria-controls')!)).toBe(list())
    expect(button()!.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(button()!)
    expect(names()).toHaveLength(5)
  })

  it('never folds away a realm that has gold', async () => {
    await open(1, 2, 3, 0, 4, 5, 6, 7)
    expect(names()).toEqual(['Realm 8', 'Realm 7', 'Realm 6', 'Realm 5', 'Realm 3', 'Realm 2', 'Realm 1'])
    expect(button()!.textContent).toBe('Show all 8')
  })

  it('has no button when nothing is left to show', async () => {
    await open(0, 0, 0, 0, 0)
    expect(names()).toHaveLength(5)
    expect(button()).toBeNull()
    cleanup()
    await open(1, 2, 3, 4, 5, 6)
    expect(names()).toHaveLength(6)
    expect(button()).toBeNull()
  })

  it('draws each bar against the richest', async () => {
    await open(20, 80, 0)
    expect(bars()).toEqual(['100%', '25%', '0%'])
  })
})
