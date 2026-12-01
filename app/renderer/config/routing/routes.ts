import { useEffect, useState } from 'preact/hooks'

// Every route in the app. A path is lowercase words naming the screen.
export const ROUTES = { home: '/home', quests: '/quests', plan: '/plan', planBoard: '/plan/board', designs: '/designs', branches: '/branches', chronicle: '/chronicle', mana: '/mana', notes: '/notes', calendar: '/calendar', hoard: '/hoard', guild: '/guild', guildTeacide: '/guild/tea-cide', library: '/library', settings: '/settings' } as const

export type Route = (typeof ROUTES)[keyof typeof ROUTES]

const ALL: readonly Route[] = Object.values(ROUTES)

export const routeOf = (hash: string): Route => ALL.find(route => route === hash.slice(1)) ?? ROUTES.home

export const hrefOf = (route: Route): string => `#${route}`

export const useRoute = (): Route => {
  const [route, setRoute] = useState(() => routeOf(window.location.hash))
  useEffect(() => {
    const heard = () => setRoute(routeOf(window.location.hash))
    window.addEventListener('hashchange', heard)

    return () => window.removeEventListener('hashchange', heard)
  }, [])

  return route
}
