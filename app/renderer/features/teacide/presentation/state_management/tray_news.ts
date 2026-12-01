// A screenshot captured from the app menu, on any page, lands in the tray. The
// Tea-cide page reads its tray again when it hears of one.
const listeners = new Set<(realm: string) => void>()

export const tellTrayChanged = (realm: string): void => {
  for (const heard of listeners) heard(realm)
}

export const onTrayChanged = (heard: (realm: string) => void): (() => void) => {
  listeners.add(heard)

  return () => void listeners.delete(heard)
}
