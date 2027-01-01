import type { Command, VisibleDevice, VisibleState } from '@netfixr/engine'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playPlug } from './plug-sounds.ts'
import { playBin } from './printer-sound.ts'
import { BUTTON_TIME, createRoomSounds, TO_BATTERY_TIME, TO_MAINS_TIME } from './room-sounds.ts'
import { playButton, playRelay, playRocker } from './switch-sounds.ts'

vi.mock('./plug-sounds.ts', () => ({ playPlug: vi.fn() }))

vi.mock('./printer-sound.ts', () => ({ playBin: vi.fn() }))

vi.mock('./switch-sounds.ts', () => ({
  playButton: vi.fn(),
  playRelay: vi.fn(),
  playRocker: vi.fn(),
}))

const device = (
  id: string,
  kind: VisibleDevice['kind'],
  powerLight: VisibleDevice['powerLight'],
  rocker: VisibleDevice['rocker'] = null,
): VisibleDevice => ({ id, kind, label: id, ports: [], powerLight, powerButton: false, rocker })

const room = (...devices: VisibleDevice[]): VisibleState => ({
  rooms: [],
  currentRoomId: 'server-room',
  devices,
  cables: [
    { id: 'patch', kind: 'patch', ends: [null, null] },
    { id: 'mains', kind: 'power', ends: [null, null] },
  ],
  tools: [],
  waiting: [],
})

const [onMains, onBattery, off] = (['on', 'battery', 'off'] as const).map((light) =>
  room(device('ups', 'ups', light)),
) as [VisibleState, VisibleState, VisibleState]

const pull: Command = { type: 'unplugCable', cableId: 'mains', end: 0 }

const plug: Command = {
  type: 'plugCable',
  cableId: 'mains',
  end: 0,
  port: { deviceId: 'wall', portId: '1' },
}

const relays = () => vi.mocked(playRelay).mock.calls.flat()

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
})

afterEach(() => void vi.useRealTimers())

describe('room sounds', () => {
  it('let the printed pages be heard as they fall into the bin', () => {
    createRoomSounds().play({ type: 'discardPages', deviceId: 'printer' }, onMains, onMains)
    expect(playBin).toHaveBeenCalledOnce()
  })

  it.each([
    [{ ...pull, cableId: 'patch' }, 'patch', 'out'],
    [plug, 'power', 'in'],
  ] as const)('let a plug be heard: %o', (command, kind, action) => {
    createRoomSounds().play(command, onMains, onMains)
    expect(vi.mocked(playPlug).mock.calls).toEqual([[kind, action]])
  })

  it.each([
    ['a cable that is put away', []],
    ['the cable of a tool', [{ id: 'patch', kind: 'patch', ends: [null, null] }]],
  ] as const)('let %s be heard as it is pulled out', (_name, cables) => {
    const before: VisibleState = {
      ...onMains,
      cables: [
        { id: 'mains', kind: 'power', ends: [null, null] },
        { id: 'patch', kind: 'patch', ends: [null, { deviceId: 'tester', portId: '1' }] },
      ],
    }

    createRoomSounds().play({ type: 'packTool', toolId: 'any' }, before, { ...before, cables })
    expect(vi.mocked(playPlug).mock.calls).toEqual([['patch', 'out']])
  })

  it('let a power button and a rocker switch be heard', () => {
    const { play } = createRoomSounds()

    const view = room(
      device('strip', 'powerStrip', 'off', 'off'),
      device('pc', 'workstation', 'on'),
    )

    play({ type: 'pressPower', deviceId: 'pc' }, view, view)
    expect(playButton).toHaveBeenCalledOnce()
    expect(playRocker).not.toHaveBeenCalled()
    play({ type: 'pressPower', deviceId: 'strip' }, view, view)
    expect(playButton).toHaveBeenCalledOnce()
    expect(vi.mocked(playRocker).mock.calls).toEqual([['off']])
  })

  it.each<Command>([
    { type: 'runTerminal', deviceId: 'pc', input: '' },
    { type: 'interrupt', deviceId: 'pc' },
    { type: 'advancePing', deviceId: 'pc', phase: 'nextPacket', sent: 1 },
    { type: 'shutDown', deviceId: 'pc' },
    { type: 'restart', deviceId: 'pc' },
    { type: 'saveFile', deviceId: 'pc', text: '' },
    { type: 'closeEditor', deviceId: 'pc' },
    {
      type: 'configureNetwork',
      deviceId: 'pc',
      automatic: false,
      ip: '',
      mask: '',
      gateway: '',
      preferredDns: '',
      alternateDns: '',
    },
    { type: 'browse', deviceId: 'pc', address: '' },
    {
      type: 'configureRouter',
      deviceId: 'pc',
      ip: '',
      mask: '',
      dhcp: false,
      first: '',
      last: '',
      reservations: [],
    },
    { type: 'startSystem', deviceId: 'pc', system: 'linux' },
    { type: 'placeTool', toolId: 'tester' },
    { type: 'packTool', toolId: 'tester' },
    { type: 'callTechnician', port: { deviceId: 'wall', portId: '1' }, fault: 'brokenWire' },
  ])('are silent about $type', (command) => {
    createRoomSounds().play(command, onMains, onBattery)
    vi.runAllTimers()

    for (const play of [playPlug, playButton, playRocker, playRelay]) {
      expect(play).not.toHaveBeenCalled()
    }
  })
})

describe('the relay of a UPS', () => {
  it('clicks right after the mains is gone, and some time after it is back', () => {
    const { play } = createRoomSounds()
    play(pull, onMains, onBattery)
    vi.advanceTimersByTime(TO_BATTERY_TIME)
    expect(relays()).toEqual(['battery'])
    play(plug, onBattery, onMains)
    vi.advanceTimersByTime(TO_MAINS_TIME - 1)
    expect(relays()).toEqual(['battery'])
    vi.advanceTimersByTime(1)
    expect(relays()).toEqual(['battery', 'on'])
    // The next power cut begins anew.
    play(pull, onMains, onBattery)
    vi.runAllTimers()
    expect(relays()).toEqual(['battery', 'on', 'battery'])
  })

  it('clicks both ways when the plug is moved in a single step', () => {
    const { play } = createRoomSounds()
    play(pull, onMains, onBattery)
    play(plug, onBattery, onMains)
    vi.runAllTimers()
    expect(relays()).toEqual(['battery', 'on'])
  })

  it('stays on the battery when the mains is gone again too soon', () => {
    const { play } = createRoomSounds()
    play(plug, onBattery, onMains)
    vi.advanceTimersByTime(TO_MAINS_TIME - 1)
    play(pull, onMains, onBattery)
    vi.runAllTimers()
    expect(relays()).toEqual([])
  })

  const press: Command = { type: 'pressPower', deviceId: 'ups' }

  it('clicks after the button when the UPS is turned on, and again when its test on the battery is over', () => {
    createRoomSounds().play(press, off, onMains)
    vi.advanceTimersByTime(BUTTON_TIME - 1)
    expect(relays()).toEqual([])
    vi.advanceTimersByTime(1)
    expect(relays()).toEqual(['battery'])
    vi.advanceTimersByTime(TO_MAINS_TIME - BUTTON_TIME - 1)
    expect(relays()).toEqual(['battery'])
    vi.advanceTimersByTime(1)
    expect(relays()).toEqual(['battery', 'on'])
  })

  it('stays on the battery when the mains is gone during that test', () => {
    const { play } = createRoomSounds()
    play(press, off, onMains)
    play(pull, onMains, onBattery)
    vi.runAllTimers()
    expect(relays()).toEqual(['battery'])
  })

  it.each([
    ['on without the mains', off, onBattery],
    ['off on the mains', onMains, off],
    ['off on the battery', onBattery, off],
  ])('clicks once, right after the button, when the UPS is turned %s', (_, before, after) => {
    createRoomSounds().play(press, before, after)
    vi.advanceTimersByTime(BUTTON_TIME)
    expect(relays()).toEqual(['battery'])
    vi.runAllTimers()
    expect(relays()).toEqual(['battery'])
  })

  it.each([
    ['battery', pull, onMains, onBattery],
    ['mains', plug, onBattery, onMains],
  ] as const)(
    'does not change over to the %s any more when the UPS is turned off',
    (_, command, before, after) => {
      const { play } = createRoomSounds()
      play(command, before, after)
      play(press, after, off)
      vi.advanceTimersByTime(BUTTON_TIME)
      expect(relays()).toHaveLength(1)
      vi.runAllTimers()
      expect(relays()).toHaveLength(1)
    },
  )

  it('rests while the UPS is off', () => {
    const { play } = createRoomSounds()
    play(pull, off, off)
    play(plug, off, off)
    vi.runAllTimers()
    expect(relays()).toEqual([])
  })

  it('goes on waiting while something else is done', () => {
    const { play } = createRoomSounds()
    play(plug, onBattery, onMains)
    play({ ...pull, cableId: 'patch' }, onMains, onMains)
    vi.runAllTimers()
    expect(relays()).toEqual(['on'])
  })

  it('is not heard from another room, nor after the end of the game', () => {
    const { play, stop } = createRoomSounds()
    play(plug, onBattery, onMains)
    play({ type: 'move', roomId: 'office' }, onMains, room())
    play({ type: 'move', roomId: 'server-room' }, room(), onBattery)
    play(plug, onBattery, onMains)
    stop()
    vi.runAllTimers()
    expect(relays()).toEqual([])
  })

  it('belongs to UPSs only', () => {
    const [before, after] = (['on', 'battery'] as const).map((light) =>
      room(device('router', 'router', light)),
    ) as [VisibleState, VisibleState]

    createRoomSounds().play(pull, before, after)
    vi.runAllTimers()
    expect(relays()).toEqual([])
  })
})
