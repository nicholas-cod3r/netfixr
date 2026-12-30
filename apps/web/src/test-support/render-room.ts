import { fireEvent } from '@testing-library/react'
import type { Point } from '../office/layout.ts'
import { SCENE } from '../office/layout.ts'

/** jsdom has no layout, so the scene is given its own size: one pixel is one scene unit. */
export const sizeScene = (container: HTMLElement): SVGSVGElement => {
  const svg = container.querySelector<SVGSVGElement>('svg.scene')

  if (!svg) {
    throw new Error('no scene')
  }

  svg.getBoundingClientRect = () => new DOMRect(0, 0, SCENE.width, SCENE.height)
  return svg
}

export const pointer = (
  type: 'pointerDown' | 'pointerMove' | 'pointerUp',
  target: Element,
  { x, y }: Point,
): void => {
  fireEvent[type](target, { clientX: x, clientY: y - SCENE.top })
}
