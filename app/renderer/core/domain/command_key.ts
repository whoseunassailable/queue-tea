// The Mac's text fields use Ctrl with a letter themselves (Ctrl+K cuts to the
// end of the line), so there only ⌘ is a command.
const isFieldKey = (key: string): boolean => key.length === 1 && /[a-z]/i.test(key) && navigator.platform.startsWith('Mac')

// Whether a key was pressed as a command: with ⌘, or with Ctrl. AltGr on
// Windows arrives as Ctrl with Alt and types a letter, so it never is one.
export const isCommand = (event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>): boolean => event.metaKey || (event.ctrlKey && !event.altKey && !isFieldKey(event.key))
