import type { VisibleDevice, VisibleState } from '@netfixr/engine'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRINTING_TIME, usePrinting } from './use-printing.ts'

const printer = (pages: number, id = 'printer'): VisibleDevice => ({
  id,
  kind: 'printer',
  label: id,
  ports: [],
  powerLight: 'on',
  powerButton: true,
  rocker: null,
  ...(pages > 0 ? { printedPages: Array.from({ length: pages }, () => 'PC-01') } : {}),
})

const room = (...devices: VisibleDevice[]): VisibleState => ({
  rooms: [],
  currentRoomId: 'room',
  devices,
  cables: [],
  tools: [],
  waiting: [],
})

const setup = () => {
  const { result, unmount } = renderHook(usePrinting)

  return {
    unmount,
    watch: (before: VisibleState, after: VisibleState) =>
      act(() => result.current.watch(before, after)),
    isPrinting: (id = 'printer') => result.current.isPrinting(printer(0, id)),
  }
}

const wait = (time: number): void => act(() => void vi.advanceTimersByTime(time))

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('a printer', () => {
  it('is printing for a while when a page comes out', () => {
    const { watch, isPrinting } = setup()
    watch(room(printer(0), printer(0, 'other')), room(printer(1), printer(0, 'other')))
    expect([isPrinting(), isPrinting('other')]).toEqual([true, false])
    wait(PRINTING_TIME - 1)
    expect(isPrinting()).toBe(true)
    wait(1)
    expect(isPrinting()).toBe(false)
  })

  it('goes on without a break when the next page comes', () => {
    const { watch, isPrinting } = setup()
    watch(room(printer(0)), room(printer(1)))
    wait(PRINTING_TIME - 1)
    watch(room(printer(1)), room(printer(2)))
    wait(PRINTING_TIME - 1)
    expect(isPrinting()).toBe(true)
    wait(1)
    expect(isPrinting()).toBe(false)
  })

  it.each([
    ['nothing comes out', room(printer(1)), room(printer(1))],
    ['its pages are thrown away', room(printer(2)), room(printer(0))],
    ['it was not in sight before', room(), room(printer(1))],
  ])('is not printing when %s', (_name, before, after) => {
    const { watch, isPrinting } = setup()
    watch(before, after)
    expect(isPrinting()).toBe(false)
  })

  it('leaves no timer behind', () => {
    const { watch, unmount } = setup()
    watch(room(printer(0)), room(printer(1)))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
