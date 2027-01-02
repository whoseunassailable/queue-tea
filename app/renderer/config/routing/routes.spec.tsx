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
  it("reads Plan's two views and the Calendar, and its old path in Plan as the Calendar", () => {
    expect(routeOf('#/plan')).toBe(ROUTES.plan)
    expect(routeOf('#/plan/board')).toBe(ROUTES.planBoard)
    expect(routeOf('#/calendar')).toBe(ROUTES.calendar)
    expect(routeOf('#/plan/calendar')).toBe(ROUTES.calendar)
    expect(routeOf('#/nowhere')).toBe(ROUTES.home)
  })

  it('swaps #/plan/calendar for #/calendar in place, on opening and on a later link', async () => {
    window.location.hash = '#/plan/calendar'
    const before = window.history.length
    render(<Shown />)

    expect(window.location.hash).toBe('#/calendar')
    expect(window.history.length).toBe(before)
    expect(shown()).toBe('/calendar')

    await act(async () => {
      window.location.hash = '#/home'
      await new Promise(done => setTimeout(done, 0))
    })
    expect(shown()).toBe('/home')
    const later = window.history.length
    await act(async () => {
      window.location.hash = '#/plan/calendar'
      await new Promise(done => setTimeout(done, 0))
    })
    expect(window.location.hash).toBe('#/calendar')
    expect(window.history.length).toBe(later + 1)
    expect(shown()).toBe('/calendar')
  })
})
