// Web screen-reader announcements (feature 003b behavior 9). This does nothing on purpose: the Undo
// bar (src/components/UndoBar.tsx) keeps an aria-live="polite" region mounted, so a screen reader
// announces the message when the bar's text changes. Calling the browser again here would make
// screen readers read the message twice.
export function announce(message: string): void {}
