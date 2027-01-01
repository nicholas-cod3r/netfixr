import { describe, expect, it } from 'vitest'
import { apply, type Command, type LineFault } from './commands.ts'
import { isSolved } from './evaluate.ts'
import { createInitialState, type GameState, type PortRef } from './model.ts'
import {
  at,
  office,
  poweredOffice,
  printer,
  spareCable,
  tester,
  withCables,
  withDevice,
} from './test-support/scenario.ts'

const start = createInitialState(office)

const run = (state: GameState, ...commands: Command[]): GameState =>
  commands.reduce((current, command) => {
    const result = apply(current, command)

    if (!result.ok) {
      throw new Error(`${command.type}: ${result.error}`)
    }

    return result.value
  }, state)

const inRack = run(start, { type: 'move', roomId: 'rack' })

const cableEnds = (state: GameState, id: string) =>
  state.cables.find((cable) => cable.id === id)?.ends

const refused = (error: string) => ({ ok: false, error })

describe('move', () => {
  it('changes the room', () => expect(inRack.currentRoomId).toBe('rack'))

  it('refuses an unknown room', () =>
    expect(apply(start, { type: 'move', roomId: 'attic' })).toEqual(refused('unknownRoom')))
})

describe('plugCable', () => {
  const plug = (cableId: string, end: 0 | 1, deviceId: string, portId: string): Command => ({
    type: 'plugCable',
    cableId,
    end,
    port: at(deviceId, portId),
  })

  it('plugs either end and leaves the other alone', () => {
    const first = run(inRack, plug('c-spare', 0, 'switch', '4'))
    expect(cableEnds(first, 'c-spare')).toEqual([at('switch', '4'), null])
    const free = run(inRack, { type: 'unplugCable', cableId: 'c-pc-b', end: 0 })
    const second = run(free, plug('c-spare', 1, 'pc-b', 'lan'))
    expect(cableEnds(second, 'c-spare')).toEqual([null, at('pc-b', 'lan')])
  })

  it('does not modify the state it was given', () => {
    run(inRack, plug('c-spare', 0, 'switch', '4'))
    expect(cableEnds(inRack, 'c-spare')).toEqual([null, null])
  })

  it('refuses a plug that does not fit', () => {
    const [state, rack] = [createInitialState(poweredOffice), 'rack']
    const loose = run(state, { type: 'unplugCable', cableId: 'p-pc', end: 1 })
    expect(apply(loose, plug('p-pc', 1, 'outlet-a', '2'))).toEqual(refused('wrongConnector'))
    const powered = run(state, { type: 'move', roomId: rack })
    expect(apply(powered, plug('c-spare', 0, 'ups', '1'))).toEqual(refused('wrongConnector'))
  })

  it('refuses an occupied port', () =>
    expect(apply(inRack, plug('c-spare', 0, 'switch', '1'))).toEqual(refused('portOccupied')))

  it('refuses an end that is already plugged', () =>
    expect(apply(inRack, plug('c-panel', 1, 'switch', '4'))).toEqual(refused('endAlreadyPlugged')))

  it.each([
    ['a cable in another room', start, plug('c-spare', 0, 'pc-a', 'lan')],
    ['a cable in the wall', inRack, plug('wall', 0, 'switch', '4')],
    ['an unknown cable', inRack, plug('nope', 0, 'switch', '4')],
    ['a device in another room', inRack, plug('c-spare', 0, 'pc-a', 'lan')],
    ['an unknown device', inRack, plug('c-spare', 0, 'nope', 'lan')],
    ['an unknown port', inRack, plug('c-spare', 0, 'switch', '99')],
    ['a concealed port', inRack, plug('c-spare', 0, 'panel', 'back')],
  ])('refuses %s without revealing more', (_name, state, command) =>
    expect(apply(state, command)).toEqual(refused('notHere')),
  )
})

describe('unplugCable', () => {
  it('leaves a loose end', () => {
    const state = run(start, { type: 'unplugCable', cableId: 'c-pc', end: 1 })
    expect(cableEnds(state, 'c-pc')).toEqual([at('pc-a', 'lan'), null])
  })

  it('refuses a loose end', () =>
    expect(apply(inRack, { type: 'unplugCable', cableId: 'c-spare', end: 0 })).toEqual(
      refused('endNotPlugged'),
    ))

  it('refuses the end that is part of a device', () => {
    const rack = run(createInitialState(poweredOffice), { type: 'move', roomId: 'rack' })
    const pull: Command = { type: 'unplugCable', cableId: 'j-strip', end: 1 }
    expect(apply(rack, pull)).toEqual(refused('captiveEnd'))
  })

  it('refuses a cable in another room', () =>
    expect(apply(start, { type: 'unplugCable', cableId: 'c-panel', end: 0 })).toEqual(
      refused('notHere'),
    ))
})

describe('pressPower', () => {
  const press = (deviceId: string): Command => ({ type: 'pressPower', deviceId })
  const powered = createInitialState(poweredOffice)
  const isOn = (state: GameState) => state.devices.find((device) => device.id === 'pc-a')?.on

  it('turns a computer off and on again', () => {
    const off = run(powered, press('pc-a'))
    expect([isOn(powered), isOn(off), isOn(run(off, press('pc-a')))]).toEqual([true, false, true])
  })

  it('does nothing without electricity', () => {
    const unplugged = run(powered, { type: 'unplugCable', cableId: 'p-pc', end: 0 })
    expect(apply(unplugged, press('pc-a'))).toEqual(refused('nothingHappens'))
  })

  it('turns a power strip off and on, even without electricity', () => {
    const rack = run(powered, { type: 'move', roomId: 'rack' })
    const isStripOn = (state: GameState) => state.devices.find(({ id }) => id === 'strip')?.on
    const off = run(rack, press('strip'))
    const unplugged = run(off, { type: 'unplugCable', cableId: 'j-strip', end: 0 })
    expect([isStripOn(off), isStripOn(run(unplugged, press('strip')))]).toEqual([false, true])
  })

  it('refuses a device without a power button', () =>
    expect(apply(powered, press('socket'))).toEqual(refused('noPowerButton')))

  it('refuses a device in another room', () =>
    expect(apply(powered, press('ups'))).toEqual(refused('notHere')))
})

describe('runTerminal', () => {
  const type = (deviceId: string, input: string): Command => ({
    type: 'runTerminal',
    deviceId,
    input,
  })

  it('keeps the history of each device', () => {
    const state = run(start, type('pc-a', 'help'), type('pc-a', 'foo'))

    expect(Object.keys(state.terminals)).toEqual(['pc-a'])
    expect(state.terminals['pc-a']!.entries.map(({ input }) => input)).toEqual(['help', 'foo'])
  })

  it('refuses a device in another room', () =>
    expect(apply(start, type('pc-b', 'help'))).toEqual(refused('notHere')))

  it('refuses a device that is not a computer', () =>
    expect(apply(start, type('socket', 'help'))).toEqual(refused('notAComputer')))

  it('refuses a computer that is off', () => {
    const off = createInitialState(withDevice(poweredOffice, 'pc-a', { on: false }))
    expect(apply(off, type('pc-a', 'help'))).toEqual(refused('poweredOff'))
  })
})

describe('starting a computer', () => {
  const powered = createInitialState(poweredOffice)
  const press: Command = { type: 'pressPower', deviceId: 'pc-a' }
  const shutDown: Command = { type: 'shutDown', deviceId: 'pc-a' }
  const restart: Command = { type: 'restart', deviceId: 'pc-a' }
  const help: Command = { type: 'runTerminal', deviceId: 'pc-a', input: 'help' }

  const look = (state: GameState) => ({
    on: state.devices[0]?.on,
    starts: state.starts['pc-a'],
    lines: state.terminals['pc-a']?.entries.length,
  })

  it('is counted, unlike turning it off', () => {
    const off = run(powered, help, press)
    expect(look(off)).toEqual({ on: false, starts: undefined, lines: undefined })
    expect(look(run(off, press))).toEqual({ on: true, starts: 1, lines: undefined })
    expect(look(run(off, press, press, press)).starts).toBe(2)
  })

  it('is possible with the button after it has been shut down', () => {
    const off = run(powered, help, shutDown)
    expect(look(off)).toEqual({ on: false, starts: undefined, lines: undefined })
    expect(look(run(off, press)).starts).toBe(1)
  })

  it('empties the screen when it restarts by itself, but keeps the settings', () => {
    const after = run(powered, help, restart, restart)
    expect(look(after)).toEqual({ on: true, starts: 2, lines: undefined })
    expect(after.devices).toEqual(powered.devices)
  })

  it.each(['shutDown', 'restart'] as const)('refuses to %s what does not run', (type) => {
    const off = run(powered, press)
    expect(apply(off, { type, deviceId: 'pc-a' })).toEqual(refused('poweredOff'))
    expect(apply(powered, { type, deviceId: 'socket' })).toEqual(refused('notAComputer'))
    expect(apply(powered, { type, deviceId: 'pc-b' })).toEqual(refused('notHere'))
  })

  it('can shut down a printer too, but not restart it', () => {
    const state = createInitialState({
      ...poweredOffice,
      startRoomId: printer.roomId!,
      devices: [...poweredOffice.devices, { ...printer, on: true }],
    })

    const deviceId = printer.id
    expect(run(state, { type: 'shutDown', deviceId }).devices.at(-1)?.on).toBe(false)
    expect(apply(state, { type: 'restart', deviceId })).toEqual(refused('notAComputer'))
  })
})

describe('configureNetwork', () => {
  const input = {
    automatic: false,
    ip: '192.168.1.50',
    mask: '255.255.0.0',
    gateway: '192.168.1.1',
    preferredDns: '9.9.9.9',
    alternateDns: '',
  }

  const configure = (deviceId: string, change = {}): Command => ({
    type: 'configureNetwork',
    deviceId,
    ...input,
    ...change,
  })

  it('replaces the settings of the computer', () => {
    const { devices } = run(start, configure('pc-a'))

    expect(devices[0]?.network).toEqual({
      ip: '192.168.1.50',
      prefix: 16,
      gateway: '192.168.1.1',
      dns: ['9.9.9.9'],
    })

    expect(devices.slice(1)).toEqual(start.devices.slice(1))
  })

  it('can take the gateway away', () =>
    expect(run(start, configure('pc-a', { gateway: '' })).devices[0]?.network).toEqual({
      ip: '192.168.1.50',
      prefix: 16,
      dns: ['9.9.9.9'],
    }))

  it('can leave the settings to the router, and take them over again', () => {
    const automatic = run(start, configure('pc-a', { automatic: true, ip: 'x' }))
    expect(automatic.devices[0]).toMatchObject({ automatic: true, network: { prefix: 16 } })
    expect(automatic.devices[0]?.network?.ip).toMatch(/^169\.254\./)
    const byHand = run(automatic, configure('pc-a')).devices[0]
    expect(byHand).toMatchObject({ automatic: false, network: { ip: '192.168.1.50' } })
  })

  it('also sets up a printer', () => {
    const withPrinter = createInitialState({
      ...office,
      startRoomId: 'rack',
      devices: [...office.devices, printer],
    })

    expect(run(withPrinter, configure('printer')).devices.at(-1)?.network?.ip).toBe('192.168.1.50')
  })

  it('refuses settings that are not valid', () =>
    expect(apply(start, configure('pc-a', { mask: '24' }))).toEqual(refused('invalidMask')))

  it('works only on a running computer in the room', () => {
    const off = createInitialState(withDevice(poweredOffice, 'pc-a', { on: false }))
    expect(apply(start, configure('pc-b'))).toEqual(refused('notHere'))
    expect(apply(start, configure('socket'))).toEqual(refused('notAComputer'))
    expect(apply(off, configure('pc-a'))).toEqual(refused('poweredOff'))
  })

  it('is not possible on Linux, where the settings are in files', () => {
    const linux = createInitialState(withDevice(office, 'pc-a', { system: 'linux' }))
    expect(apply(linux, configure('pc-a'))).toEqual(refused('notHere'))
  })
})

describe('the editor', () => {
  const deviceId = 'pc-a'
  const linux = createInitialState(withDevice(poweredOffice, 'pc-a', { system: 'linux' }))
  const open = (input: string): Command => ({ type: 'runTerminal', deviceId, input })
  const save = (text: string, deviceId = 'pc-a'): Command => ({ type: 'saveFile', deviceId, text })
  const close = (deviceId = 'pc-a'): Command => ({ type: 'closeEditor', deviceId })
  const dnsOf = ({ devices }: GameState) => devices[0]?.network?.dns

  it('saves a file as often as wanted, until it is closed', () => {
    const state = run(linux, open('nano notes'), save('a'), save('b'))
    expect(state.files).toEqual({ 'pc-a': { '/home/user/notes': 'b' } })
    const closed = run(state, close())
    expect(closed.terminals['pc-a']!.entries).toHaveLength(1)
    expect(apply(closed, save('c'))).toEqual(refused('notHere'))
  })

  it('changes the DNS servers at once', () => {
    const state = run(linux, open('sudo nano /etc/resolv.conf'), save('nameserver 9.9.9.9'))
    expect([dnsOf(linux), dnsOf(state)]).toEqual([['192.168.1.1'], ['9.9.9.9']])
    // Files are still there after a restart, unlike what is on the screen.
    const later = run(state, { type: 'restart', deviceId })
    expect([dnsOf(later), later.files]).toEqual([['9.9.9.9'], state.files])
  })

  it('gives no network settings to a computer that has none', () => {
    const blank = createInitialState(
      withDevice(office, 'pc-a', { system: 'linux', network: undefined }),
    )

    const state = run(blank, open('sudo nano /etc/resolv.conf'), save('nameserver 9.9.9.9'))
    expect(state.devices).toEqual(blank.devices)
  })

  it('lets only the administrator change the files of the system', () =>
    expect(apply(run(linux, open('nano /etc/hostname')), save('a'))).toEqual(
      refused('permissionDenied'),
    ))

  it('works only on a running computer in the room', () => {
    const off = run(linux, open('nano notes'), { type: 'pressPower', deviceId })

    for (const command of [save('a'), close()]) {
      expect(apply(off, command)).toEqual(refused('poweredOff'))
    }

    for (const command of [save('a', 'pc-b'), close('pc-b')]) {
      expect(apply(linux, command)).toEqual(refused('notHere'))
    }
  })
})

describe('placeTool and packTool', () => {
  const place: Command = { type: 'placeTool', toolId: 'testerMain' }
  const pack: Command = { type: 'packTool', toolId: 'testerMain' }
  const move = (roomId: string): Command => ({ type: 'move', roomId })

  const packed = createInitialState({
    ...office,
    devices: [...office.devices, tester('testerMain')],
  })

  const roomOf = (state: GameState) =>
    state.devices.find((device) => device.id === 'testerMain')?.roomId

  const plugged = run(packed, move('rack'), place, {
    type: 'plugCable',
    cableId: 'c-spare',
    end: 0,
    port: at('testerMain', 'rj45'),
  })

  it('take a tool out of the bag, to another room and back into the bag', () => {
    const here = run(packed, place)
    const there = run(here, move('rack'), place)

    expect([packed, here, there, run(there, pack)].map(roomOf)).toEqual([
      undefined,
      'office',
      'rack',
      undefined,
    ])
  })

  it('cannot plug a cable into a tool that is in the bag', () => {
    expect(
      apply(run(packed, move('rack')), {
        type: 'plugCable',
        cableId: 'c-spare',
        end: 0,
        port: at('testerMain', 'rj45'),
      }),
    ).toEqual(refused('notHere'))
  })

  it.each([
    ['put away', plugged, pack, undefined],
    ['fetched from another room', run(plugged, move('office')), place, 'office'],
  ])('pull the cable out of a tool that is %s', (_name, state, command, roomId) => {
    const after = run(state, command)
    expect(roomOf(after)).toBe(roomId)
    expect(after.cables).toEqual(inRack.cables)
  })

  it.each([
    ['something that is not a tool', 'pc-a'],
    ['a cable of the office', 'c-spare'],
    ['something that does not exist', 'nope'],
  ])('refuse %s', (_name, toolId) =>
    expect(apply(packed, { type: 'packTool', toolId })).toEqual(refused('notHere')),
  )

  describe('with a spare cable', () => {
    const bag = createInitialState(withCables(office, spareCable()))
    const placeCable: Command = { type: 'placeTool', toolId: 'spare' }
    const packCable: Command = { type: 'packTool', toolId: 'spare' }

    const plugIn: Command = {
      type: 'plugCable',
      cableId: 'spare',
      end: 1,
      port: at('switch', '4'),
    }

    const roomOfCable = (state: GameState) =>
      state.cables.find((cable) => cable.id === 'spare')?.roomId

    const inUse = run(bag, move('rack'), placeCable, plugIn)

    it('take it out, to another room and back into the bag', () => {
      const here = run(bag, placeCable)
      const there = run(here, move('rack'), placeCable)

      expect([bag, here, there, run(there, packCable)].map(roomOfCable)).toEqual([
        undefined,
        'office',
        'rack',
        undefined,
      ])
    })

    it('cannot use it while it is in the bag', () =>
      expect(apply(run(bag, move('rack')), plugIn)).toEqual(refused('notHere')))

    it.each([
      ['put away', inUse, packCable, undefined],
      ['fetched from another room', run(inUse, move('office')), placeCable, 'office'],
    ])('pull it out when it is %s', (_name, state, command, roomId) => {
      const after = run(state, command)
      expect([roomOfCable(after), cableEnds(after, 'spare')]).toEqual([roomId, [null, null]])
    })
  })
})

describe('callTechnician', () => {
  const wall = office.cables.find((cable) => cable.id === 'wall')!
  const damaged = createInitialState(withCables(office, { ...wall, brokenWires: [3, 6] }))
  const front = at('socket', 'front')

  const call = (port: PortRef, fault: LineFault = 'brokenWire'): Command => ({
    type: 'callTechnician',
    port,
    fault,
  })

  it.each([
    ['the socket', damaged, front],
    ['the patch panel', run(damaged, { type: 'move', roomId: 'rack' }), at('panel', 'front')],
  ])('has the line repaired from %s', (_name, state, port) => {
    expect(isSolved(state, office.goals)).toBe(false)
    expect(isSolved(run(state, call(port)), office.goals)).toBe(true)
  })

  it.each<[string, GameState, LineFault]>([
    ['another fault', damaged, 'shortCircuit'],
    ['yet another fault', damaged, 'swappedWires'],
    ['a line that is sound', start, 'brokenWire'],
    ['a line that has been repaired', run(damaged, call(front)), 'brokenWire'],
  ])('is in vain for %s', (_name, state, fault) =>
    expect(apply(state, call(front, fault))).toEqual(refused('wrongDiagnosis')),
  )

  it.each([
    ['another room', at('panel', 'front')],
    ['a concealed port', at('socket', 'back')],
    ['a port without a line behind it', at('pc-a', 'lan')],
    ['an unknown port', at('socket', 'nope')],
    ['an unknown device', at('nope', 'front')],
  ])('is refused for %s', (_name, port) =>
    expect(apply(damaged, call(port))).toEqual(refused('notHere')),
  )

  it('is refused for a socket that no line leads to', () => {
    const cut = createInitialState(withCables(office, { ...wall, ends: [null, null] }))
    expect(apply(cut, call(front))).toEqual(refused('notHere'))
  })
})
