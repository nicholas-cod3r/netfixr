import type { Cable, Condition, Device, Goal, Scenario } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { buildIdle, buildTicket, findReferenceErrors } from './schema.ts'

const pc = (id: string, roomId = 'a'): Device => ({
  id,
  kind: 'workstation',
  roomId,
  label: id,
  mac: `02:00:00:00:00:0${id.at(-1)}`,
  ports: [
    { id: 'lan', label: 'LAN' },
    { id: 'ac', label: 'AC', connector: 'inlet' },
  ],
})

const socket = (front?: string, back?: string): Device => ({
  id: 'socket',
  kind: 'wallSocket',
  roomId: 'a',
  label: 'W1',
  ports: [
    { id: 'front', label: 'W1', through: front },
    { id: 'back', label: 'W1', through: back },
  ],
})

const cable = (id: string, change: Partial<Cable> = {}): Cable => ({
  id,
  kind: 'patch',
  roomId: 'a',
  ends: [{ deviceId: 'pc-1', portId: 'lan' }, null],
  ...change,
})

const valid: Scenario = {
  id: 'test',
  version: 1,
  officeVersion: 2,
  startRoomId: 'a',
  rooms: [{ id: 'a' }, { id: 'b' }],
  devices: [pc('pc-1'), pc('pc-2', 'b'), socket('back', 'front')],
  cables: [
    cable('c-1'),
    cable('c-2', {
      kind: 'fixed',
      roomId: undefined,
      ends: [null, { deviceId: 'pc-2', portId: 'lan' }],
    }),
  ],
  goals: [{ type: 'canReach', deviceId: 'pc-1', target: '8.8.8.8' }],
  hints: [
    { id: 'hasLink:pc-1', until: [{ type: 'hasLink', deviceId: 'pc-1' }] },
    { id: 'address', until: [{ type: 'canReach', deviceId: 'pc-1', target: '8.8.8.8' }] },
  ],
}

const internet = valid.hints[1]!

const lan: Condition = { type: 'isConnected', deviceId: 'pc-1', portId: 'lan' }

describe('findReferenceErrors', () => {
  it('accepts a consistent scenario', () => expect(findReferenceErrors(valid)).toEqual([]))

  it('accepts a tool in the bag, but not in an unknown room', () => {
    const errors = (kind: Device['kind'], roomId?: string) =>
      findReferenceErrors({
        ...valid,
        devices: [...valid.devices, { ...pc('tool-3'), kind, roomId }],
      })

    for (const kind of ['testerMain', 'laptop'] as const) {
      expect(errors(kind)).toEqual([])
      expect(errors(kind, 'x')).toEqual(['tool-3: unknown room x'])
    }
  })

  it('accepts a spare cable in the bag, but not in an unknown room', () => {
    const errors = (roomId?: string) =>
      findReferenceErrors({
        ...valid,
        cables: [...valid.cables, cable('spare', { spare: true, roomId, ends: [null, null] })],
      })

    expect(errors()).toEqual([])
    expect(errors('x')).toEqual(['spare: unknown room x'])
  })

  it.each<[string, Partial<Scenario>, string]>([
    [
      'spare power cable',
      { cables: [cable('c-1', { kind: 'power', spare: true, ends: [null, null] })] },
      'c-1: only a patch cable can be spare',
    ],
    ['duplicate room', { rooms: [{ id: 'a' }, { id: 'b' }, { id: 'b' }] }, 'duplicate room b'],
    [
      'duplicate device',
      { devices: [...valid.devices, { ...pc('pc-1'), mac: '02:00:00:00:00:09' }] },
      'duplicate device pc-1',
    ],
    [
      'duplicate cable',
      { cables: [cable('c-1'), cable('c-1', { ends: [null, null] })] },
      'duplicate cable c-1',
    ],
    ['unknown start room', { startRoomId: 'x' }, 'startRoomId: unknown room x'],
    [
      'device in an unknown room',
      { devices: [...valid.devices, pc('pc-3', 'x')] },
      'pc-3: unknown room x',
    ],
    [
      'device without a room',
      { devices: [...valid.devices, { ...pc('pc-3'), roomId: undefined }] },
      'pc-3: unknown room undefined',
    ],
    [
      'computer without a MAC address',
      { devices: [...valid.devices, { ...pc('pc-3'), mac: undefined }] },
      'pc-3: a MAC address is missing',
    ],
    [
      'printer without a MAC address',
      { devices: [...valid.devices, { ...pc('pc-3'), kind: 'printer', mac: undefined }] },
      'pc-3: a MAC address is missing',
    ],
    [
      'duplicate MAC address',
      { devices: [...valid.devices, { ...pc('pc-3'), mac: '02:00:00:00:00:01' }] },
      'duplicate MAC address 02:00:00:00:00:01',
    ],
    [
      'duplicate port',
      {
        devices: [
          ...valid.devices,
          {
            ...pc('pc-3'),
            ports: [
              { id: 'lan', label: '1' },
              { id: 'lan', label: '2' },
            ],
          },
        ],
      },
      'pc-3: duplicate port lan',
    ],
    [
      'one-way passage',
      { devices: [pc('pc-1'), pc('pc-2', 'b'), socket('back')] },
      'socket/front: through must be mutual between two ports',
    ],
    [
      'passage to nowhere',
      { devices: [pc('pc-1'), pc('pc-2', 'b'), socket('x')] },
      'socket/front: through must be mutual between two ports',
    ],
    [
      'passage to itself',
      { devices: [pc('pc-1'), pc('pc-2', 'b'), socket('front')] },
      'socket/front: through must be mutual between two ports',
    ],
    [
      'patch cable without a room',
      { cables: [cable('c-1', { roomId: undefined, ends: [null, null] })] },
      'c-1: unknown room undefined',
    ],
    [
      'cable to an unknown device',
      { cables: [cable('c-1', { ends: [{ deviceId: 'x', portId: 'lan' }, null] })] },
      'c-1: unknown port x/lan',
    ],
    [
      'cable to an unknown port',
      { cables: [cable('c-1', { ends: [{ deviceId: 'pc-1', portId: 'x' }, null] })] },
      'c-1: unknown port pc-1/x',
    ],
    [
      'network cable in a power inlet',
      { cables: [cable('c-1', { ends: [{ deviceId: 'pc-1', portId: 'ac' }, null] })] },
      'c-1: does not fit into pc-1/ac',
    ],
    [
      'power cable the wrong way round',
      {
        cables: [cable('c-1', { kind: 'power', ends: [{ deviceId: 'pc-1', portId: 'ac' }, null] })],
      },
      'c-1: does not fit into pc-1/ac',
    ],
    [
      'cord without its device',
      { cables: [cable('c-1', { kind: 'cord', ends: [null, null] })] },
      'c-1: must be attached to its device',
    ],
    [
      'power cable without a room',
      { cables: [cable('c-1', { kind: 'power', roomId: undefined, ends: [null, null] })] },
      'c-1: unknown room undefined',
    ],
    [
      'patch cable between rooms',
      { cables: [cable('c-1', { ends: [{ deviceId: 'pc-2', portId: 'lan' }, null] })] },
      'c-1: pc-2/lan is in another room',
    ],
    [
      'two cables in a port',
      { cables: [cable('c-1'), cable('c-2')] },
      'port pc-1/lan has more than one cable',
    ],
    [
      'hint about an unknown device',
      { hints: [internet, { id: 'h', until: [{ type: 'hasPower', deviceId: 'x' }] }] },
      'hint h: unknown device x',
    ],
    [
      'hint about a port of an unknown device',
      { hints: [internet, { id: 'h', until: [{ ...lan, deviceId: 'x' }] }] },
      'hint h: unknown device x',
    ],
    [
      'hint about an unknown port',
      { hints: [internet, { id: 'h', until: [lan, { ...lan, portId: 'x' }] }] },
      'hint h: unknown port pc-1/x',
    ],
    [
      'hint about an unknown cable',
      {
        hints: [
          internet,
          {
            id: 'h',
            until: [
              { type: 'isSound', cableId: 'c-1' },
              { type: 'isSound', cableId: 'x' },
            ],
          },
        ],
      },
      'hint h: unknown cable x',
    ],
    ['two hints with the same id', { hints: [internet, internet] }, 'duplicate hint address'],
    [
      'hint with the id of the closing one',
      { hints: [{ ...internet, id: 'solved' }] },
      'hint solved: this id is reserved',
    ],
    [
      'goal without a hint',
      { hints: [{ id: 'h', until: [{ type: 'canReach', deviceId: 'pc-1', target: '1.1.1.1' }] }] },
      'goal canReach pc-1: no hint is for this alone',
    ],
    [
      'goal with a hint that can be done in another way',
      { hints: [{ id: 'h', until: [...internet.until, lan] }] },
      'goal canReach pc-1: no hint is for this alone',
    ],
  ])('reports %s', (_name, change, message) =>
    expect(findReferenceErrors({ ...valid, ...change })).toEqual([message]),
  )

  it.each<[string, Goal]>([
    ['computer', { type: 'canReach', deviceId: 'x', target: '8.8.8.8' }],
    ['printer', { type: 'canPrint', deviceId: 'pc-1', printerId: 'x' }],
  ])('reports a goal with an unknown %s, and its hint as well', (_name, goal) =>
    expect(
      findReferenceErrors({ ...valid, goals: [goal], hints: [{ id: 'h', until: [goal] }] }),
    ).toEqual(['goal: unknown device x', 'hint h: unknown device x']),
  )
})

describe('buildTicket', () => {
  const { id, version, officeVersion, startRoomId, goals, hints, ...rest } = valid
  const home = { roomId: startRoomId, computerId: 'pc-1' }
  const office = { ...rest, version: officeVersion, home }
  const ticket = { id, version, level: 2, roomId: 'b', goals, hints }

  it('starts from the working office', () =>
    expect(buildTicket(office, ticket)).toEqual({
      level: 2,
      roomId: 'b',
      scenario: valid,
    }))

  it('names a hint without an id after what it is about', () => {
    const unnamed = hints.map(({ until }) => ({ until }))
    const sound = { until: [{ type: 'isSound', cableId: 'c-1' }] }
    const { scenario } = buildTicket(office, { ...ticket, hints: [...unnamed, sound] })

    expect(scenario.hints.map((hint) => hint.id)).toEqual([
      'hasLink:pc-1',
      'canReach:pc-1',
      'isSound:c-1',
    ])
  })

  it('needs an id for a hint that can be done in more than one way', () => {
    const until = [...hints[0]!.until, ...hints[1]!.until]

    expect(() => buildTicket(office, { ...ticket, hints: [...hints, { until }] })).toThrow(
      'a hint needs an id',
    )
  })

  it('changes only the cables of the ticket', () => {
    const cables = [{ id: 'c-1', ends: [null, null] }]
    const { scenario } = buildTicket(office, { ...ticket, cables })
    expect(scenario.cables.map((item) => item.ends)).toEqual([[null, null], valid.cables[1]!.ends])
  })

  it('damages a cable without unplugging it', () => {
    const cables = [{ id: 'c-2', brokenWires: [3] }]
    const { scenario } = buildTicket(office, { ...ticket, cables })
    expect(scenario.cables).toEqual([valid.cables[0], { ...valid.cables[1], brokenWires: [3] }])
  })

  it('changes only the network settings of the devices of the ticket', () => {
    const network = { ip: '192.168.1.5', prefix: 24 }
    const { scenario } = buildTicket(office, { ...ticket, devices: [{ id: 'pc-2', network }] })

    expect(scenario.devices).toEqual(
      valid.devices.map((device) => (device.id === 'pc-2' ? { ...device, network } : device)),
    )
  })

  it('changes the printer that is set on a computer, removes it or leaves it alone', () => {
    const printer = { address: '192.168.1.30' }
    const [first, ...others] = office.devices
    const withPrinter = { ...office, devices: [{ ...first, printer }, ...others] }

    const printerAfter = (change: object) =>
      buildTicket(withPrinter, { ...ticket, devices: [{ id: 'pc-1', ...change }] }).scenario
        .devices[0]!.printer

    expect(printerAfter({ printer: { address: '192.168.1.31' } })).toEqual({
      address: '192.168.1.31',
    })

    expect(printerAfter({ printer: null })).toBeUndefined()
    expect(printerAfter({ automatic: true })).toEqual(printer)
  })

  it.each([[[]], [[0]], [[9]]])('rejects %j as broken wires', (brokenWires) =>
    expect(() => buildTicket(office, { ...ticket, cables: [{ id: 'c-2', brokenWires }] })).toThrow(
      'brokenWires',
    ),
  )

  it('reports every mistake in the references', () => {
    const changes = {
      cables: [{ id: 'x', ends: [null, null] }],
      devices: [{ id: 'y', network: { ip: '192.168.1.5', prefix: 24 } }],
    }

    expect(() => buildTicket(office, { ...ticket, roomId: 'x', ...changes })).toThrow(
      'test: change of unknown cable x; change of unknown device y; roomId: unknown room x',
    )
  })

  it('rejects unknown fields, so typing mistakes surface', () => {
    expect(() => buildTicket(office, { ...ticket, golas: [] })).toThrow('golas')
    expect(() => buildTicket({ ...office, cabels: [] }, ticket)).toThrow('cabels')
  })

  describe('without a ticket', () => {
    it('is the working office', () =>
      expect(buildIdle(office)).toEqual({
        ...valid,
        id: 'no-ticket',
        version: 1,
        goals: [],
        hints: [],
      }))

    it.each([
      { roomId: 'a', computerId: 'x' },
      { roomId: 'b', computerId: 'pc-1' },
      { roomId: 'a', computerId: 'back' },
    ])('needs a computer for the player: %j', (home) =>
      expect(() => buildIdle({ ...office, home })).toThrow(
        `home: ${home.computerId} is not a workstation in ${home.roomId}`,
      ),
    )
  })
})
