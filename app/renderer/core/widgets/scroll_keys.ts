// Whether a key pressed in an open menu or popover would scroll the page
// behind it: PageUp and PageDown, and Space anywhere but on a button, where it
// presses the button instead. Stopping a key from reaching the page's own
// handlers doesn't stop the browser scrolling, and the scroll closes the menu
// and drops focus to the page, so these are prevented too.
export const scrollsPage = (event: KeyboardEvent) => event.key === 'PageUp' || event.key === 'PageDown' || (event.key === ' ' && !(event.target instanceof HTMLButtonElement))
