import { createContext } from 'preact'
import { useContext } from 'preact/hooks'

// Whether the app runs on the Mac, for the keys and places a line names. The
// app's frame says it from the engine.
export const OnMacContext = createContext(true)

export const useOnMac = (): boolean => useContext(OnMacContext)
