import type { GameSession, VisibleState } from '@netfixr/engine'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useGame } from './use-game.ts'

const view = (currentRoomId: string): VisibleState => ({
  rooms: [],
  currentRoomId,
  devices: [],
  cables: [],
  tools: [],
})

const move = (roomId: string) => ({ type: 'move', roomId }) as const

const setup = (overrides: Partial<GameSession>) => {
  const session: GameSession = {
    view: vi.fn(),
    save: vi.fn(),
    check: vi.fn(),
    dispatch: async (command) => ({ view: view(command.type === 'move' ? command.roomId : '?') }),
    ...overrides,
  }

  const [onAccepted, onSolved] = [vi.fn(), vi.fn()]

  return {
    onAccepted,
    onSolved,
    ...renderHook(() => useGame(session, view('start'), onAccepted, onSolved)),
  }
}

describe('useGame', () => {
  it('starts from the initial view', () => {
    const { result } = setup({})
    expect([result.current.view.currentRoomId, result.current.notice]).toEqual(['start', null])
  })

  it('shows the view after the last command', async () => {
    const { result, onAccepted } = setup({})
    await act(() => result.current.run(move('a'), move('b')))

    expect(onAccepted.mock.calls).toEqual([
      [move('a'), view('start'), view('a')],
      [move('b'), view('a'), view('b')],
    ])

    expect([result.current.view.currentRoomId, result.current.notice]).toEqual(['b', null])
  })

  it('tells about a repair, which cannot be seen', async () => {
    const { result } = setup({})

    await act(() =>
      result.current.run({
        type: 'callTechnician',
        port: { deviceId: 'wall', portId: '1' },
        fault: 'brokenWire',
      }),
    )

    expect(result.current.notice).toBe('repaired')
  })

  it('stops at a refused command and tells why, then recovers', async () => {
    const dispatch = vi
      .fn<GameSession['dispatch']>()
      .mockResolvedValueOnce({ view: view('a'), error: 'portOccupied' })
      .mockResolvedValue({ view: view('c') })

    const { result, onAccepted } = setup({ dispatch })
    expect(await act(() => result.current.run(move('a'), move('b')))).toBe(false)
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(onAccepted).not.toHaveBeenCalled()
    expect(result.current.notice).toBe('portOccupied')
    expect(await act(() => result.current.run(move('c')))).toBe(true)
    expect([result.current.view.currentRoomId, result.current.notice]).toEqual(['c', null])
  })

  it('keeps the view when the connection is lost, and goes on afterwards', async () => {
    const dispatch = vi
      .fn<GameSession['dispatch']>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ view: view('b') })

    const { result } = setup({ dispatch })
    await act(() => result.current.run(move('a')))

    expect([result.current.view.currentRoomId, result.current.notice]).toEqual([
      'start',
      'connectionLost',
    ])

    await act(() => result.current.run(move('b')))
    expect([result.current.view.currentRoomId, result.current.notice]).toEqual(['b', null])
  })

  it('sends the next command only after the previous answer', async () => {
    const answers: (() => void)[] = []

    const dispatch = vi.fn<GameSession['dispatch']>(
      (command) =>
        new Promise((resolve) => {
          answers.push(() =>
            resolve({ view: view(command.type === 'move' ? command.roomId : '?') }),
          )
        }),
    )

    const { result } = setup({ dispatch })
    let done: Promise<unknown> = Promise.resolve()

    await act(async () => {
      done = Promise.all([result.current.run(move('a')), result.current.run(move('b'))])
    })

    expect(dispatch).toHaveBeenCalledTimes(1)
    await act(async () => answers[0]!())
    expect(dispatch).toHaveBeenCalledTimes(2)

    await act(async () => {
      answers[1]!()
      await done
    })

    expect(result.current.view.currentRoomId).toBe('b')
  })

  it.each([
    [true, 'solved'],
    [false, 'notSolved'],
  ])('reports a ticket closed with solved=%s as %s', async (solved, notice) => {
    const { result, onSolved } = setup({ check: async () => ({ solved }) })
    await act(() => result.current.closeTicket())
    expect(result.current.notice).toBe(notice)
    expect(onSolved).toHaveBeenCalledTimes(solved ? 1 : 0)
    act(() => result.current.dismissNotice())
    expect(result.current.notice).toBeNull()
  })
})
