import { afterEach, describe, expect, it, vi } from 'vitest'
import { playClick } from './click.ts'

describe('playClick', () => {
  afterEach(() => vi.restoreAllMocks())

  it('takes turns with the recordings, each from its beginning', async () => {
    const played: HTMLMediaElement[] = []

    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      expect(this.currentTime).toBe(0)
      played.push(this)
      this.currentTime = 0.1
      return Promise.resolve()
    })

    for (let plug = 0; plug < 4; plug++) {
      await playClick()
    }

    expect(new Set(played.map((audio) => audio.src)).size).toBe(3)
    expect(played[3]).toBe(played[0])
  })

  it('stays silent without an error when the browser cannot play', async () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValue(new Error('no audio'))

    await expect(playClick()).resolves.toBeUndefined()
    expect(play).toHaveBeenCalledTimes(1)
  })
})
