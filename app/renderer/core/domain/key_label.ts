const SIGNS: readonly (readonly [string, string])[] = [['⌘', 'Ctrl'], ['⌥', 'Alt'], ['⇧', 'Shift']]

// The app's text names keys with the Mac's signs. Off the Mac they're said as
// Windows says them: ⇧⌘N is Ctrl+Shift+N, and ⌘↩ is Ctrl+Enter.
export const keyLabel = (text: string, onMac: boolean): string =>
  onMac
    ? text
    : text
        .replace(/[⌘⌥⇧]+ ?/g, held => `${SIGNS.filter(([sign]) => held.includes(sign)).map(([, name]) => name).join('+')}+`)
        .replaceAll('↩', 'Enter')
        .replaceAll('⌫', 'Delete')
