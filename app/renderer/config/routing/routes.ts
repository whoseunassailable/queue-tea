import { useEffect, useState } from 'preact/hooks'

// Every route in the app. A path is lowercase words naming the screen.
export const ROUTES = { home: '/home', quests: '/quests', plan: '/plan', planBoard: '/plan/board', designs: '/designs', branches: '/branches', chronicle: '/chronicle', notes: '/notes', calendar: '/calendar', hoard: '/hoard', guild: '/guild', guildTeacide: '/guild/tea-cide', library: '/library', settings: '/settings' } as const

export type Route = (typeof ROUTES)[keyof typeof ROUTES]

// Paths a screen used to have, and where that screen is now. Mana & time is
// part of the Chronicle.
const MOVED: Readonly<Record<string, Route>> = { '/mana': ROUTES.chronicle }

const ALL: readonly Route[] = Object.values(ROUTES)

export const routeOf = (hash: string): Route => {
  const path = hash.slice(1)

  return MOVED[path] ?? ALL.find(route => route === path) ?? ROUTES.home
}

export const hrefOf = (route: Route): string => `#${route}`

// An old path is swapped for the new one in place, so Back doesn't land on it
// and bounce forward again.
const settle = (): Route => {
  const moved = MOVED[window.location.hash.slice(1)]
  if (moved !== undefined) window.history.replaceState(window.history.state, '', hrefOf(moved))

  return routeOf(window.location.hash)
}

export const useRoute = (): Route => {
  const [route, setRoute] = useState(settle)
  useEffect(() => {
    const heard = () => setRoute(settle())
    window.addEventListener('hashchange', heard)

    return () => window.removeEventListener('hashchange', heard)
  }, [])

  return route
}
