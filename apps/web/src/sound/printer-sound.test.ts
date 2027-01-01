import { afterEach, expect, it, vi } from 'vitest'
import { playBin, playPrinter, stopPrinter } from './printer-sound.ts'

afterEach(() => void vi.restoreAllMocks())

it('prints with a sound, which can be stopped while it lasts', () => {
  let isPaused = true
  const { prototype } = HTMLMediaElement
  vi.spyOn(prototype, 'paused', 'get').mockImplementation(() => isPaused)

  const play = vi.spyOn(prototype, 'play').mockImplementation(async () => {
    isPaused = false
  })

  const pause = vi.spyOn(prototype, 'pause').mockImplementation(() => {
    isPaused = true
  })

  stopPrinter()
  expect(pause).not.toHaveBeenCalled()
  playPrinter()
  expect(play).toHaveBeenCalledOnce()
  stopPrinter()
  stopPrinter()
  expect(pause).toHaveBeenCalledOnce()
})

it('has a sound for the bin too', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  playBin()
  const [recording] = play.mock.contexts as HTMLMediaElement[]
  expect(recording?.src).toContain('paper-bin')
})
