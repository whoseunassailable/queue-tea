import { useEffect, useState } from 'preact/hooks'

const useWindow = (read: () => number): number => {
  const [value, setValue] = useState(read)
  useEffect(() => {
    const heard = () => setValue(read())
    window.addEventListener('resize', heard)

    return () => window.removeEventListener('resize', heard)
  }, [])

  return value
}

// The window's width and height, for the layouts CSS can't decide alone.
export const useWindowWidth = (): number => useWindow(() => window.innerWidth)
export const useWindowHeight = (): number => useWindow(() => window.innerHeight)
