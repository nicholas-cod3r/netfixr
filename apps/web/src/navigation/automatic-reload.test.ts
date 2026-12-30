import { afterEach, expect, it, vi } from 'vitest'
import { reloadWithoutAsking } from './automatic-reload.ts'

const added = vi.spyOn(window, 'addEventListener')

// The listeners of one test would answer in the next one too.
afterEach(() => {
  for (const [type, listener] of added.mock.calls) {
    window.removeEventListener(type, listener)
  }

  added.mockClear()
})

it.each([
  [null, true],
  ['vite:beforeFullReload', false],
  ['vite:ws:disconnect', false],
])('after %s, whether the browser asks: %s', (announced, asks) => {
  const listeners = new Map<string, () => void>()
  reloadWithoutAsking({ on: (event, listener) => listeners.set(event, listener) })
  window.addEventListener('beforeunload', (event) => event.preventDefault())

  if (announced) {
    listeners.get(announced)!()
  }

  const isAsked = !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(isAsked).toBe(asks)
})
