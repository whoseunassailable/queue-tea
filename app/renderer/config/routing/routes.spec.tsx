// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/preact'
import { afterEach, describe, expect, it } from 'vitest'

import { routeOf, ROUTES, useRoute } from './routes'

afterEach(() => {
  cleanup()
  window.location.hash = ''
})

const Shown = () => <p data-testid="route">{useRoute()}</p>
const shown = () => document.querySelector('[data-testid="route"]')!.textContent

describe('routes', () => {
  it("reads Plan's three views, and the old Calendar path as Plan's Calendar", () => {
    expect(routeOf('#/plan')).toBe(ROUTES.plan)
    expect(routeOf('#/plan/board')).toBe(ROUTES.planBoard)
    expect(routeOf('#/plan/calendar')).toBe(ROUTES.planCalendar)
    expect(routeOf('#/calendar')).toBe(ROUTES.planCalendar)
    expect(routeOf('#/nowhere')).toBe(ROUTES.home)
  })

  it('swaps #/calendar for #/plan/calendar in place, on opening and on a later link', async () => {
    window.location.hash = '#/calendar'
    const before = window.history.length
    render(<Shown />)

    expect(window.location.hash).toBe('#/plan/calendar')
    expect(window.history.length).toBe(before)
    expect(shown()).toBe('/plan/calendar')

    await act(async () => {
      window.location.hash = '#/home'
      await new Promise(done => setTimeout(done, 0))
    })
    expect(shown()).toBe('/home')
    const later = window.history.length
    await act(async () => {
      window.location.hash = '#/calendar'
      await new Promise(done => setTimeout(done, 0))
    })
    expect(window.location.hash).toBe('#/plan/calendar')
    expect(window.history.length).toBe(later + 1)
    expect(shown()).toBe('/plan/calendar')
  })
})
