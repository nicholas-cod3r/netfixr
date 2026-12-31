import { describe, expect, it } from 'vitest'
import { apply } from './commands.ts'
import { createInitialState, type Cable, type GameState, type Scenario } from './model.ts'
import { observe } from './observe.ts'
import {
  at,
  cord,
  fibre,
  office,
  patch,
  power,
  poweredOffice,
  printer,
  spareCable,
  tester,
  withCables,
  withDevice,
} from './test-support/scenario.ts'

const start = createInitialState(office)

const inRack = (scenario: Scenario): GameState => ({
  ...createInitialState(scenario),
  currentRoomId: 'rack',
})

const port = (state: GameState, deviceId: string, portId: string) =>
  observe(state)
    .devices.find((device) => device.id === deviceId)
    ?.ports.find((item) => item.id === portId)

describe('observe', () => {
  it('shows exactly what is in the room and nothing more', () => {
    expect(observe(start)).toEqual({
      rooms: [{ id: 'office' }, { id: 'rack' }],
      currentRoomId: 'office',
      devices: [
        {
          id: 'pc-a',
          kind: 'workstation',
          label: 'pc-a',
          ports: [{ id: 'lan', label: 'LAN', connector: 'rj45', led: 'light', occupied: true }],
          powerLight: 'on',
          powerButton: false,
          rocker: null,
          desktop: {
            system: 'windows',
            terminal: { entries: [], prompt: 'C:\\>' },
            network: {
              mac: '02:00:00:00:00:10',
              automatic: false,
              ip: '192.168.1.10',
              mask: '255.255.255.0',
              gateway: '192.168.1.1',
              dns: ['192.168.1.1'],
              status: 'connected',
            },
            starts: 0,
          },
        },
        {
          id: 'socket',
          kind: 'wallSocket',
          label: 'W1',
          ports: [{ id: 'front', label: 'W1', connector: 'rj45', led: null, occupied: true }],
          powerLight: null,
          powerButton: false,
          rocker: null,
        },
      ],
      cables: [{ id: 'c-pc', kind: 'patch', ends: [at('pc-a', 'lan'), at('socket', 'front')] }],
      tools: [],
      waiting: [],
    })
  })

  it('gives the same view whatever is wrong in another room, as long as nothing shows here', () => {
    const otherUnplugged = withCables(office, patch('c-pc-b', 'rack', at('pc-b', 'lan'), null))
    expect(observe(createInitialState(otherUnplugged))).toEqual(observe(start))
  })

  it('never reveals uplinks, concealed ports or broken wires', () => {
    const wall = office.cables.find((cable) => cable.id === 'wall')!
    const damaged = withCables(office, { ...wall, brokenWires: [3] })
    const text = JSON.stringify([observe(createInitialState(damaged)), observe(inRack(damaged))])

    for (const secret of [
      'wan":',
      '198.51.100',
      'reservations',
      'concealed',
      'through',
      '"back"',
      'goals',
      'wall"',
      'brokenWires',
    ]) {
      expect(text).not.toContain(secret)
    }
  })

  it('shows link lights and free ports', () => {
    expect(port(inRack(office), 'switch', '1')).toMatchObject({ led: 'light', occupied: true })
    expect(port(inRack(office), 'switch', '4')).toMatchObject({ led: 'off', occupied: false })
    const loose = withCables(office, patch('c-router', 'rack', at('switch', '2'), null))
    expect(port(inRack(loose), 'switch', '2')).toMatchObject({ led: 'off', occupied: true })
  })

  it('shows the sticker of a router as it was printed, whatever address the router has', () => {
    const sticker = '192.168.1.1'
    const network = { ip: '192.168.7.1', prefix: 24 }
    const view = observe(inRack(withDevice(office, 'router', { sticker, network })))
    expect(view.devices.find(({ id }) => id === 'router')?.sticker).toBe(sticker)
    expect(view.devices.find(({ id }) => id === 'switch')).not.toHaveProperty('sticker')
  })

  it('shows power ports without a link light, power cables and power buttons', () => {
    const view = observe(createInitialState(poweredOffice))
    const pc = view.devices.find((device) => device.id === 'pc-a')

    expect(pc?.ports[1]).toEqual({
      id: 'ac',
      label: 'AC',
      connector: 'inlet',
      led: null,
      occupied: true,
    })

    expect(pc?.powerButton).toBe(true)
    expect(view.cables.map((cable) => cable.kind)).toEqual(['patch', 'power'])
  })

  it('shows neither a desktop nor link lights on a computer that is off', () => {
    const state = createInitialState(withDevice(poweredOffice, 'pc-a', { on: false }))
    const pc = observe(state).devices[0]
    expect([pc?.powerLight, pc?.ports[0]?.led]).toEqual(['off', 'off'])
    expect(pc).not.toHaveProperty('desktop')
  })

  it('shows the position of a rocker switch apart from its light', () => {
    const strip = (scenario: Scenario) =>
      observe(inRack(scenario)).devices.find((device) => device.id === 'strip')

    const unplugged = withCables(poweredOffice, cord('j-strip', 'rack', null, at('strip', 'ac')))
    const off = withDevice(poweredOffice, 'strip', { on: false })
    const look = { powerButton: false }
    expect(strip(poweredOffice)).toMatchObject({ ...look, rocker: 'on', powerLight: 'on' })
    expect(strip(unplugged)).toMatchObject({ ...look, rocker: 'on', powerLight: 'off' })
    expect(strip(off)).toMatchObject({ ...look, rocker: 'off', powerLight: 'off' })
  })

  it('shows how far an ONT is that has power', () => {
    const ont = (...cables: Cable[]) =>
      observe(inRack(withCables(poweredOffice, ...cables))).devices.find(({ id }) => id === 'ont')

    expect(ont()).toMatchObject({ powerLight: 'on', ont: 'online' })
    const loose = fibre('c-fibre', 'rack', at('fibre-entry', 'fibre'), null)
    expect(ont(loose)).toMatchObject({ powerLight: 'on', ont: 'lost' })
    const dark = ont(power('p-ont', 'rack', null, at('ont', 'ac')))
    expect(dark?.powerLight).toBe('off')
    expect(dark).not.toHaveProperty('ont')
  })

  it('shows the tools wherever they are, but the lamps only of those in the room', () => {
    const [main, remote] = [tester('testerMain', 'office'), tester('testerRemote')]

    const view = observe(
      createInitialState(
        withCables({ ...office, devices: [...office.devices, main, remote] }, spareCable()),
      ),
    )

    expect(view.tools).toEqual([
      { id: 'testerMain', kind: 'testerMain', label: 'testerMain', roomId: 'office' },
      { id: 'testerRemote', kind: 'testerRemote', label: 'testerRemote', roomId: null },
      { id: 'spare', kind: 'patchCable', label: null, roomId: null },
    ])

    expect(view.devices.slice(2)).toEqual([
      {
        id: 'testerMain',
        kind: 'testerMain',
        label: 'testerMain',
        ports: [{ id: 'rj45', label: 'RJ45', connector: 'rj45', led: null, occupied: false }],
        powerLight: 'on',
        powerButton: false,
        rocker: null,
        lamps: Array(8).fill(false),
      },
    ])
  })

  it('shows a spare cable in the room among the cables and the tools', () => {
    const { cables, tools } = observe(createInitialState(withCables(office, spareCable('office'))))

    expect(cables.at(-1)).toEqual({ id: 'spare', kind: 'patch', spare: true, ends: [null, null] })
    expect(cables[0]).not.toHaveProperty('spare')
    expect(tools).toEqual([{ id: 'spare', kind: 'patchCable', label: null, roomId: 'office' }])
  })

  it('reveals addresses only on the running computers of the room', () => {
    const inOffice = JSON.stringify(observe(start))
    expect(inOffice).toContain('192.168.1.10')
    expect(inOffice).not.toContain('192.168.1.20')
    const off = createInitialState(withDevice(poweredOffice, 'pc-a', { on: false }))
    expect(JSON.stringify(observe(off))).not.toContain('192.168')
    const router = observe(inRack(office)).devices.find((device) => device.id === 'router')
    expect(JSON.stringify(router)).not.toContain('192.168')
  })

  it('shows the settings of a printer on its own screen, but only while it is running', () => {
    const panelOf = (change = {}) =>
      observe(
        inRack({ ...office, devices: [...office.devices, { ...printer, ...change }] }),
      ).devices.at(-1)

    expect(panelOf()?.panel).toMatchObject({
      network: { ip: '192.168.1.30', status: 'disconnected' },
      starts: 0,
    })

    expect(panelOf({ on: false })).not.toHaveProperty('panel')
  })

  it('shows what is open in the browser', () => {
    const opened = apply(start, { type: 'browse', deviceId: 'pc-a', address: '192.168.1.99' })

    expect(opened.ok && observe(opened.value).devices[0]?.desktop?.browser).toEqual({
      address: '192.168.1.99',
      page: { type: 'error', host: '192.168.1.99', reason: 'unreachable' },
    })
  })

  it('shows the file that is open in the editor as it was last saved', () => {
    const linux = createInitialState(withDevice(office, 'pc-a', { system: 'linux' }))
    const deviceId = 'pc-a'

    const editorAfter = (input: string, text?: string) => {
      const opened = apply(linux, { type: 'runTerminal', deviceId, input })
      const next = opened.ok ? opened.value : linux
      const saved = text === undefined ? null : apply(next, { type: 'saveFile', deviceId, text })
      return observe(saved?.ok ? saved.value : next).devices[0]?.desktop?.terminal.editor
    }

    const notes = { path: '/home/user/notes', writable: true }
    expect(editorAfter('ls')).toBeUndefined()
    expect(editorAfter('nano notes')).toEqual({ ...notes, text: '', isNew: true })
    expect(editorAfter('nano notes', 'a')).toEqual({ ...notes, text: 'a', isNew: false })

    expect(editorAfter('nano /etc/hostname')).toEqual({
      path: '/etc/hostname',
      text: 'pc-a\n',
      isNew: false,
      writable: false,
    })
  })

  it('shows what was typed into a terminal', () => {
    const result = apply(start, { type: 'runTerminal', deviceId: 'pc-a', input: 'help' })

    if (!result.ok) {
      throw new Error(result.error)
    }

    const terminal = observe(result.value).devices[0]?.desktop?.terminal
    expect(terminal?.entries.map(({ input }) => input)).toEqual(['help'])
  })
})
