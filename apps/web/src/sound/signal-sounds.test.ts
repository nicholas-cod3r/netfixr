import { afterEach, expect, it, vi } from 'vitest'
import { playSignal } from './signal-sounds.ts'

afterEach(() => void vi.restoreAllMocks())

it('tells a mistake from a success', () => {
  const played: string[] = []

  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this.src.replace(/.*\//, ''))
    return Promise.resolve()
  })

  playSignal('mistake')
  playSignal('success')
  expect(played).toEqual([expect.stringContaining('mistake'), expect.stringContaining('success')])
})
