import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Clock } from './Clock.tsx'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('shows the time as it passes, until it is no longer needed', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 9, 59, 58) })
  const { container, unmount } = render(<Clock />)
  const texts = () => [...container.querySelectorAll('span')].map((item) => item.textContent)
  expect(texts()).toEqual(['09:59', '30/12/2026'])

  act(() => {
    vi.advanceTimersByTime(3000)
  })

  expect(texts()).toEqual(['10:00', '30/12/2026'])
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
