import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { playPlug } from './plug-sounds.ts'

const played: string[] = []

beforeAll(() => void vi.useFakeTimers())
afterAll(() => void vi.useRealTimers())

beforeEach(() => {
  // Whatever was pulled out in one test is long over in the next one.
  vi.advanceTimersByTime(1000)
  played.length = 0

  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    expect(this.currentTime).toBe(0)
    played.push(this.src.replace(/.*\//, ''))
    this.currentTime = 0.1
    return Promise.resolve()
  })
})

afterEach(() => void vi.restoreAllMocks())

describe('playPlug', () => {
  it('takes turns with the recordings, each from its beginning', async () => {
    for (let plug = 0; plug < 4; plug++) {
      await playPlug('patch', 'in')
    }

    expect(new Set(played).size).toBe(3)
    expect(played[3]).toBe(played[0])
  })

  it.each([
    ['patch', 'in', 'rj45-in'],
    ['patch', 'out', 'rj45-out'],
    ['fibre', 'in', 'rj45-in'],
    ['power', 'in', 'power-in'],
    ['cord', 'out', 'power-out'],
  ] as const)('has its own sound for a %s cable going %s', async (kind, action, name) => {
    await playPlug(kind, action)
    expect(played.join()).toContain(name)
  })

  it('lets a plug be heard coming out before it goes in elsewhere', async () => {
    await playPlug('power', 'out')
    const second = playPlug('power', 'in')
    await vi.advanceTimersByTimeAsync(200)
    expect(played).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(100)
    await second
    expect(played[1]).toContain('power-in')
  })

  it('stays silent without an error when the browser cannot play', async () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockRejectedValueOnce(new Error('no audio'))

    await expect(playPlug('patch', 'in')).resolves.toBeUndefined()
    expect(play).toHaveBeenCalled()
  })
})
