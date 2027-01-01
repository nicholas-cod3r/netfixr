import type { GameSession, VisibleState, WaitingOnt, WaitingPing } from '@netfixr/engine'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ONT_TIMES, PING_TIMES, useGame } from './use-game.ts'

const view = (currentRoomId: string): VisibleState => ({
  rooms: [],
  currentRoomId,
  devices: [],
  cables: [],
  tools: [],
  waiting: [],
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

  const [onAccepted, onRefused] = [vi.fn(), vi.fn()]

  return {
    onAccepted,
    onRefused,
    ...renderHook(() => useGame(session, view('start'), onAccepted, onRefused, vi.fn())),
  }
}

describe('an ONT that is busy', () => {
  const starting: WaitingOnt = { deviceId: 'ont', phase: 'starting' }
  const registering: WaitingOnt = { deviceId: 'ont', phase: 'registering' }
  const during = (...waiting: WaitingOnt[]) => ({ view: { ...view('a'), waiting } })
  const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))
  const dispatch = vi.fn<GameSession['dispatch']>()

  beforeEach(() => {
    vi.useFakeTimers()
    dispatch.mockReset()
  })

  afterEach(() => void vi.useRealTimers())

  const sent = () =>
    dispatch.mock.calls.map(([command]) => command).filter(({ type }) => type === 'advanceOnt')

  it('gets on after its time, whatever the player does meanwhile', async () => {
    dispatch.mockResolvedValue(during(starting))
    const { result, onAccepted } = setup({ dispatch })
    await act(() => result.current.run(move('a')))
    await wait(ONT_TIMES.starting - 1000)
    await act(() => result.current.run(move('a')))
    expect(sent()).toEqual([])
    dispatch.mockResolvedValue(during(registering))
    await wait(1000)
    expect(sent()).toEqual([{ type: 'advanceOnt', ...starting }])
    dispatch.mockResolvedValue(during())
    await wait(ONT_TIMES.registering)
    expect(sent()).toHaveLength(2)
    await wait(60_000)
    expect(sent()).toHaveLength(2)
    expect(result.current.view.waiting).toEqual([])
    expect(onAccepted).toHaveBeenCalledTimes(2)
  })

  it('leaves the message of the game alone, and tries again without a connection', async () => {
    dispatch.mockResolvedValueOnce({ ...during(registering), error: 'portOccupied' })
    dispatch.mockRejectedValueOnce(new Error('offline'))
    dispatch.mockResolvedValue(during())
    const { result } = setup({ dispatch })
    await act(() => result.current.run(move('a')))
    await wait(ONT_TIMES.registering)
    expect([sent().length, result.current.view.waiting]).toEqual([1, [registering]])
    await wait(ONT_TIMES.registering)
    expect([sent().length, result.current.view.waiting]).toEqual([2, []])
    expect(result.current.notice).toBe('portOccupied')
  })

  it('is forgotten when the player leaves the game', async () => {
    dispatch.mockResolvedValue(during(starting))
    const { result, unmount } = setup({ dispatch })
    await act(() => result.current.run(move('a')))
    unmount()
    await wait(60_000)
    expect(sent()).toEqual([])
  })
})

describe('a ping that is running', () => {
  const ping = (deviceId: string, phase: WaitingPing['phase'], sent: number): WaitingPing => ({
    deviceId,
    phase,
    sent,
  })

  const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('sends its packets in its own time, whatever another one does', async () => {
    const pings = new Map([
      ['fast', ping('fast', 'nextPacket', 1)],
      ['slow', ping('slow', 'noAnswer', 0)],
    ])

    const sent: string[] = []

    const dispatch: GameSession['dispatch'] = async (command) => {
      if (command.type === 'advancePing') {
        const { deviceId, phase, sent: before } = command
        expect(pings.get(deviceId)).toEqual({ deviceId, phase, sent: before })
        pings.set(deviceId, ping(deviceId, phase, before + 1))
        sent.push(deviceId)
      }

      return { view: { ...view('a'), waiting: [...pings.values()] } }
    }

    const { result, onAccepted } = setup({ dispatch })
    await act(() => result.current.run(move('a')))
    await wait(PING_TIMES.nextPacket - 1)
    expect(sent).toEqual([])
    await wait(1)
    expect(sent).toEqual(['fast'])

    // One by one, because every packet needs the view after the one before.
    for (let time = PING_TIMES.nextPacket; time < PING_TIMES.noAnswer; time += 1000) {
      await wait(1000)
    }

    expect(sent.filter((id) => id === 'fast')).toHaveLength(4)
    expect(sent.filter((id) => id === 'slow')).toHaveLength(1)
    expect(onAccepted).toHaveBeenCalledOnce()
  })
})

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

    const { result, onAccepted, onRefused } = setup({ dispatch })
    expect(await act(() => result.current.run(move('a'), move('b')))).toBe(false)
    expect(onRefused.mock.calls).toEqual([[move('a')]])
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

  it('has no message when nothing happens', async () => {
    const press = { type: 'pressPower', deviceId: 'pc' } as const
    const dispatch = async () => ({ view: view('a'), error: 'nothingHappens' }) as const
    const { result, onRefused } = setup({ dispatch })
    expect(await act(() => result.current.run(press))).toBe(false)
    expect(onRefused.mock.calls).toEqual([[press]])
    expect([result.current.notice, result.current.refusedPort]).toEqual([null, null])
  })

  it('tells where a plug was refused, until something else is done', async () => {
    const port = { deviceId: 'sw', portId: '1' }
    const plug = { type: 'plugCable', cableId: 'c', end: 0, port } as const

    const dispatch = vi
      .fn<GameSession['dispatch']>()
      .mockResolvedValue({ view: view('a') })
      .mockResolvedValueOnce({ view: view('a'), error: 'wrongConnector' })

    const { result } = setup({ dispatch })
    await act(() => result.current.run(plug))
    expect([result.current.notice, result.current.refusedPort]).toEqual(['wrongConnector', port])
    await act(() => result.current.run(move('b')))
    expect([result.current.notice, result.current.refusedPort]).toEqual([null, null])
  })

  it('takes a message away before the same one comes again', async () => {
    let answer = (): void => undefined

    const check = vi
      .fn<GameSession['check']>()
      .mockResolvedValueOnce({ solved: false })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answer = () => resolve({ solved: false })
        }),
      )

    const { result } = setup({ check })
    await act(() => result.current.check())
    expect(result.current.notice).toBe('notSolved')
    await act(async () => void result.current.check())
    expect(result.current.notice).toBeNull()
    await act(async () => answer())
    expect(result.current.notice).toBe('notSolved')
  })

  it.each([
    [true, null],
    [false, 'notSolved'],
  ])('checks a ticket with solved=%s, which gives the message %s', async (solved, notice) => {
    const { result } = setup({ check: async () => ({ solved }) })
    expect(await act(() => result.current.check())).toBe(solved)
    expect(result.current.notice).toBe(notice)
    act(() => result.current.announce('solved'))
    expect(result.current.notice).toBe('solved')
    act(() => result.current.dismissNotice())
    expect(result.current.notice).toBeNull()
  })
})
