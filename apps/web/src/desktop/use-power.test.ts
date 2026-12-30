import type { VisibleDevice, VisibleState } from '@netfixr/engine'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLOSING_TIME, DARK_TIME, STARTING_TIME, usePower } from './use-power.ts'

/** A computer that has been started so many times, or that is off. */
const pc = (starts: number | null, id = 'pc'): VisibleDevice => ({
  id,
  kind: 'workstation',
  label: id,
  ports: [],
  powerLight: starts === null ? 'off' : 'on',
  powerButton: true,
  rocker: null,
  ...(starts === null
    ? {}
    : {
        desktop: {
          system: 'windows',
          terminal: { entries: [], prompt: '' },
          network: { ip: '', mask: '', gateway: '', dns: [], status: 'connected' },
          starts,
        },
      }),
})

const room = (...devices: VisibleDevice[]): VisibleState => ({
  rooms: [],
  currentRoomId: 'room',
  devices,
  cables: [],
  tools: [],
})

const setup = () => {
  const { result, unmount } = renderHook(() => usePower())
  const complete = vi.fn<() => Promise<unknown>>(async () => true)
  return {
    unmount,
    complete,
    phaseOf: (device: VisibleDevice) => result.current.phaseOf(device),
    watch: (before: VisibleState, after: VisibleState) =>
      act(() => {
        result.current.watch(before, after)
      }),
    close: (phase: 'shutDown' | 'restart') =>
      act(() => {
        result.current.close(pc(0), phase, complete)
      }),
    completeAll: () =>
      act(async () => {
        result.current.completeAll()
      }),
  }
}

const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('turning on', () => {
  it.each([
    ['turned on', null],
    ['restarted', 0],
  ])('goes on from a dark screen after a computer is %s', async (_name, before) => {
    const { watch, phaseOf } = setup()
    watch(room(pc(before)), room(pc(1)))
    expect(phaseOf(pc(1))).toBe('dark')
    await wait(DARK_TIME)
    expect(phaseOf(pc(1))).toBe('starting')
    await wait(STARTING_TIME - 1)
    expect(phaseOf(pc(1))).toBe('starting')
    await wait(1)
    expect(phaseOf(pc(1))).toBeUndefined()
  })

  it('leaves the others alone', () => {
    const { watch, phaseOf } = setup()
    watch(room(pc(null), pc(0, 'other')), room(pc(1), pc(0, 'other')))
    expect(phaseOf(pc(0, 'other'))).toBeUndefined()
  })

  it('does not take a computer for a new one that only came in sight', () => {
    const { watch, phaseOf } = setup()
    watch(room(), room(pc(1)))
    expect(phaseOf(pc(1))).toBeUndefined()
  })

  it('starts all over when the computer is turned off and on meanwhile', async () => {
    const { watch, phaseOf } = setup()
    watch(room(pc(null)), room(pc(1)))
    await wait(DARK_TIME - 100)
    watch(room(pc(1)), room(pc(null)))
    watch(room(pc(null)), room(pc(2)))
    await wait(200)
    expect([phaseOf(pc(1)), phaseOf(pc(2))]).toEqual([undefined, 'dark'])
  })
})

describe('closing', () => {
  it.each(['shutDown', 'restart'] as const)('takes time before the %s', async (phase) => {
    const { close, complete, phaseOf } = setup()
    close(phase)
    await wait(CLOSING_TIME - 1)
    expect([phaseOf(pc(0)), complete.mock.calls.length]).toEqual([phase, 0])
    await wait(1)
    expect([phaseOf(pc(0)), complete.mock.calls.length]).toEqual([undefined, 1])
  })

  it('lasts until the computer is really off', async () => {
    const { close, complete, phaseOf } = setup()
    let done = (): void => undefined
    complete.mockReturnValue(new Promise<void>((resolve) => (done = resolve)))
    close('shutDown')
    await wait(CLOSING_TIME * 2)
    expect(phaseOf(pc(0))).toBe('shutDown')
    done()
    await wait(0)
    expect(phaseOf(pc(0))).toBeUndefined()
  })

  it('can be completed at once, but only once', async () => {
    const { close, complete, completeAll } = setup()
    close('shutDown')
    await completeAll()
    await completeAll()
    await wait(CLOSING_TIME)
    expect(complete).toHaveBeenCalledOnce()
  })

  it('ends when the computer loses its power', async () => {
    const { close, complete, watch, phaseOf } = setup()
    close('restart')
    watch(room(pc(0)), room(pc(null)))
    await wait(CLOSING_TIME)
    expect([phaseOf(pc(0)), complete.mock.calls.length]).toEqual([undefined, 0])
  })
})

it('leaves no timer behind', () => {
  const { watch, unmount } = setup()
  watch(room(pc(null)), room(pc(1)))
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
