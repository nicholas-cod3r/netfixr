import type { KeyboardEvent } from 'react'
import type { Point } from './layout.ts'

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

/** On the page. */
export const middleOf = (element: Element): Point => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}
