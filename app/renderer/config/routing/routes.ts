import { useEffect, useState } from 'preact/hooks'

// Every route in the app. A path is lowercase words naming the screen.
export const ROUTES = { home: '/home', quests: '/quests', plan: '/plan', planBoard: '/plan/board', calendar: '/calendar', designs: '/designs', branches: '/branches', chronicle: '/chronicle', notes: '/notes', hoard: '/hoard', teacide: '/tea-cide', academy: '/academy', library: '/library', settings: '/settings' } as const

export type Route = (typeof ROUTES)[keyof typeof ROUTES]

// Paths that moved: an old link still lands where the screen is now. The
// Calendar was Plan's third view for a while; Mana & time is part of the Chronicle; the
// Guild Hall's helpers live in each realm.
export const MOVED: Readonly<Record<string, Route>> = { '/plan/calendar': ROUTES.calendar, '/mana': ROUTES.chronicle, '/guild': ROUTES.home, '/guild/tea-cide': ROUTES.teacide, '/guild/academy': ROUTES.academy }

const ALL: readonly Route[] = Object.values(ROUTES)

export const routeOf = (hash: string): Route => {
  const path = hash.slice(1)

  return MOVED[path] ?? ALL.find(route => route === path) ?? ROUTES.home
}

export const hrefOf = (route: Route): string => `#${route}`

// A moved path is swapped for its new one in place, so Back doesn't return to it
// and bounce forward again.
const settled = (): Route => {
  const moved = MOVED[window.location.hash.slice(1)]
  if (moved === undefined) return routeOf(window.location.hash)
  window.history.replaceState(window.history.state, '', hrefOf(moved))

  return moved
}

export const useRoute = (): Route => {
  const [route, setRoute] = useState(settled)
  useEffect(() => {
    const heard = () => setRoute(settled())
    window.addEventListener('hashchange', heard)

    return () => window.removeEventListener('hashchange', heard)
  }, [])

  return route
}
