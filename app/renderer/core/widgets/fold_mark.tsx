// The one mark for what folds (app.css): a corner that points right when it's
// folded and down when it's open. It starts the line of what it folds, and the
// button around it says aloud which it is.
export const FoldMark = ({ isOpen }: { isOpen: boolean }) => <span class={isOpen ? 'fold-mark open' : 'fold-mark'} aria-hidden="true" />
