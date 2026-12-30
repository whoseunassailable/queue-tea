import { createContext } from 'preact'
import { useContext, useEffect, useState } from 'preact/hooks'

// Calm mode, for what moves itself. The theme stops every CSS animation under
// .calm; a drawing that code moves has to be told.
export const CalmContext = createContext(false)

const LESS_MOTION = '(prefers-reduced-motion: reduce)'

const lessMotion = (): MediaQueryList | null => (typeof matchMedia === 'undefined' ? null : matchMedia(LESS_MOTION))

// Whether to stand still: Calm mode is on, or the computer asks for less motion.
export const useStill = (): boolean => {
  const isCalm = useContext(CalmContext)
  const [isLess, setLess] = useState(() => lessMotion()?.matches ?? false)
  useEffect(() => {
    const media = lessMotion()
    if (media === null) return
    const read = () => setLess(media.matches)
    read()
    media.addEventListener('change', read)

    return () => media.removeEventListener('change', read)
  }, [])

  return isCalm || isLess
}
