import type { KeyboardEvent } from 'react'

/**
 * The letter that is pressed together with the Ctrl key, or null. Many keyboards write characters
 * such as @ and # with AltGr, which Windows reports as Ctrl and Alt together: those are not meant.
 */
export const controlLetter = ({ key, ctrlKey, altKey }: KeyboardEvent): string | null =>
  ctrlKey && !altKey && /^[a-z]$/i.test(key) ? key.toLowerCase() : null
