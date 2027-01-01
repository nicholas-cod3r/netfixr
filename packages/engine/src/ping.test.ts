import { describe, expect, it } from 'vitest'
import { apply, type Command } from './commands.ts'
import { createInitialState, type GameState, type Scenario, type WaitingPing } from './model.ts'
import { observe } from './observe.ts'
import { MAX_LINES } from './terminal.ts'
import { at, office, poweredOffice, withDevice } from './test-support/scenario.ts'

const deviceId = 'pc-a'
const windows = createInitialState(office)

const linuxOf = (scenario: Scenario): GameState =>
  createInitialState(withDevice(scenario, deviceId, { system: 'linux' }))

const linux = linuxOf(office)
const stop: Command = { type: 'interrupt', deviceId }
const unplug: Command = { type: 'unplugCable', cableId: 'c-pc', end: 0 }
const plug: Command = { type: 'plugCable', cableId: 'c-pc', end: 0, port: at(deviceId, 'lan') }
const type = (input: string): Command => ({ type: 'runTerminal', deviceId, input })

const play = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const waitingIn = (state: GameState) => observe(state).waiting[0] as WaitingPing | undefined

/** Lets the time pass until the next packets have been dealt with. */
const wait = (state: GameState, packets = 1): GameState =>
  packets === 0
    ? state
    : wait(play(state, { type: 'advancePing', ...waitingIn(state)! }), packets - 1)

const outputOf = (state: GameState) => state.terminals[deviceId]!.entries.at(-1)!.output
const terminalIn = (state: GameState) => observe(state).devices[0]?.desktop?.terminal

describe('a ping on Windows', () => {
  it('prints one line at a time and ends after four', () => {
    let state = play(windows, type('ping 192.168.1.1'))
    const lengths = [outputOf(state).length]

    while (waitingIn(state)) {
      expect(waitingIn(state)?.phase).toBe('nextPacket')
      expect(terminalIn(state)?.running).toBe(true)
      state = wait(state)
      lengths.push(outputOf(state).length)
    }

    // The last line comes together with the summary.
    expect(lengths).toEqual([2, 3, 4, 8])
    expect(terminalIn(state)).not.toHaveProperty('running')
  })

  it.each([
    ['10.0.0.5', 'noAnswer'],
    ['192.168.1.99', 'noNeighbour'],
  ])('waits for every packet to %s', (target, phase) => {
    const state = play(windows, type(`ping ${target}`))
    expect(outputOf(state)).toHaveLength(1)
    expect(waitingIn(state)).toEqual({ deviceId, phase, sent: 0 })
    expect(waitingIn(wait(state))).toEqual({ deviceId, phase, sent: 1 })
  })

  it.each(['ping -t 192.168.1.1', 'ping 192.168.1.1 /T'])('does not end with "%s"', (input) => {
    const state = wait(play(windows, type(input)), 9)
    expect(outputOf(state)).toHaveLength(11)

    expect(outputOf(play(state, stop)).slice(11)).toEqual([
      '',
      'Ping statistics for 192.168.1.1:',
      '    Packets: Sent = 10, Received = 10, Lost = 0 (0% loss)',
      'Control-C',
      '^C',
    ])
  })

  it('notices at once what the player does with the cable', () => {
    const state = wait(play(windows, type('ping -t 192.168.1.1'), unplug))
    const after = play(wait(play(state, plug)), stop)

    expect(outputOf(after).slice(1, 4)).toEqual([
      'Reply from 192.168.1.1: bytes=32 time<1ms TTL=64',
      'PING: transmit failed. General failure.',
      'Reply from 192.168.1.1: bytes=32 time<1ms TTL=64',
    ])

    expect(outputOf(after)).toContain('    Packets: Sent = 3, Received = 2, Lost = 1 (33% loss)')
  })

  it('takes longer to the internet, and not always equally long', () => {
    const lines = outputOf(wait(play(windows, type('ping -t 8.8.8.8')), 9)).slice(1)
    const times = lines.map((line) => Number(/time=(\d+)ms/.exec(line)?.[1]))
    expect(new Set(times).size).toBeGreaterThan(1)
    expect(Math.min(...times)).toBeGreaterThan(5)
  })

  it('forgets its oldest lines', () => {
    const state = wait(play(windows, type('ping -t 192.168.1.1')), MAX_LINES)
    expect(outputOf(state)).toHaveLength(MAX_LINES)
    expect(outputOf(state)[0]).toMatch(/^Reply/)
  })
})

describe('a ping on Linux', () => {
  it('goes on until it is stopped', () => {
    const state = wait(play(linux, type('ping 192.168.1.1')), 9)
    expect(waitingIn(state)).toEqual({ deviceId, phase: 'nextPacket', sent: 10 })

    expect(outputOf(play(state, stop)).slice(10)).toEqual([
      '64 bytes from 192.168.1.1: icmp_seq=10 ttl=64 time=0.4 ms',
      '^C',
      '--- 192.168.1.1 ping statistics ---',
      '10 packets transmitted, 10 received, 0% packet loss',
    ])
  })

  it('takes longer to the internet', () =>
    expect(outputOf(play(linux, type('ping 8.8.8.8')))[1]).toMatch(/ time=1\d\.\d ms$/))

  it('waits for an answer only after the last packet', () => {
    const state = play(linux, type('ping -c 3 10.0.0.5'))
    expect(waitingIn(state)).toMatchObject({ phase: 'nextPacket', sent: 1 })
    expect(waitingIn(wait(state))).toMatchObject({ phase: 'noAnswer', sent: 2 })
    expect(waitingIn(wait(state, 2))).toBeUndefined()
  })

  it('looks for a neighbour before the first line only', () => {
    const state = play(linux, type('ping 192.168.1.99'))
    expect(waitingIn(state)).toMatchObject({ phase: 'noNeighbour', sent: 0 })
    expect(waitingIn(wait(state))).toMatchObject({ phase: 'nextPacket', sent: 1 })

    expect(outputOf(play(state, stop)).at(-1)).toBe(
      '1 packets transmitted, 0 received, 100% packet loss',
    )
  })

  it('tells that the cable has been pulled out', () => {
    const after = play(wait(play(linux, type('ping 192.168.1.1'), unplug), 2), stop)

    expect(outputOf(after).slice(2)).toEqual([
      'ping: sendmsg: Network is unreachable',
      'ping: sendmsg: Network is unreachable',
      '^C',
      '--- 192.168.1.1 ping statistics ---',
      '3 packets transmitted, 1 received, 66.6667% packet loss',
    ])
  })
})

describe('a running ping', () => {
  const running = play(windows, type('ping -t 192.168.1.1'))

  it('keeps the command line busy', () => {
    for (const input of ['help', '']) {
      expect(apply(running, type(input))).toEqual({ ok: false, error: 'commandRunning' })
    }

    expect(outputOf(play(running, stop, type('cls')))).toEqual([])
  })

  it('goes on while the player is in another room', () => {
    const away = play(running, { type: 'move', roomId: 'rack' })
    expect(outputOf(wait(away, 3))).toHaveLength(5)
  })

  it('ends when the computer loses its power', () => {
    const state = play(createInitialState(poweredOffice), type('ping -t 192.168.1.1'))
    const off = play(state, { type: 'unplugCable', cableId: 'p-pc', end: 1 })
    expect(waitingIn(off)).toBeUndefined()
    expect(apply(off, stop)).toEqual({ ok: false, error: 'poweredOff' })
  })

  it.each<[string, GameState, Partial<WaitingPing>]>([
    ['it has been sent already', running, { sent: 0 }],
    ['it takes longer by now', running, { phase: 'noAnswer' }],
    ['it was stopped', play(running, stop), {}],
  ])('does not send a packet when %s', (_name, state, change) =>
    expect(
      apply(state, { type: 'advancePing', deviceId, phase: 'nextPacket', sent: 1, ...change }),
    ).toEqual({ ok: false, error: 'nothingHappens' }),
  )

  it('may have finished just before it is stopped', () =>
    expect(play(windows, stop)).toEqual(windows))
})
