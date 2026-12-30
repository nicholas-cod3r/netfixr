import type { KeyboardEvent } from 'react'

/** Makes a drawn shape react to the same keys as a real button. */
export const onActivate =
  (action: () => void) =>
  (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return
    }

    event.preventDefault()
    action()
  }
