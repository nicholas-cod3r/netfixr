import type { Cable, Device, Scenario } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { buildTicket, findReferenceErrors } from './schema.ts'

const pc = (id: string, roomId = 'a'): Device => ({
  id,
  kind: 'workstation',
  roomId,
  label: id,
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
}

describe('findReferenceErrors', () => {
  it('accepts a consistent scenario', () => expect(findReferenceErrors(valid)).toEqual([]))

  it.each<[string, Partial<Scenario>, string]>([
    ['duplicate room', { rooms: [{ id: 'a' }, { id: 'b' }, { id: 'b' }] }, 'duplicate room b'],
    ['duplicate device', { devices: [...valid.devices, pc('pc-1')] }, 'duplicate device pc-1'],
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
      'goal for an unknown device',
      { goals: [{ type: 'canReach', deviceId: 'x', target: '8.8.8.8' }] },
      'goal: unknown device x',
    ],
  ])('reports %s', (_name, change, message) =>
    expect(findReferenceErrors({ ...valid, ...change })).toEqual([message]),
  )
})

describe('buildTicket', () => {
  const { id, version, startRoomId, goals, ...office } = valid
  const ticket = { id, version, level: 2, startRoomId, goals, cables: [] }

  it('starts from the working office', () =>
    expect(buildTicket(office, ticket)).toEqual({ level: 2, scenario: valid }))

  it('changes only the cables of the ticket', () => {
    const cables = [{ id: 'c-1', ends: [null, null] }]
    const { scenario } = buildTicket(office, { ...ticket, cables })
    expect(scenario.cables.map((item) => item.ends)).toEqual([[null, null], valid.cables[1]!.ends])
  })

  it('reports every mistake in the references', () => {
    const cables = [{ id: 'x', ends: [null, null] }]

    expect(() => buildTicket(office, { ...ticket, startRoomId: 'x', cables })).toThrow(
      'test: change of unknown cable x; startRoomId: unknown room x',
    )
  })

  it('rejects unknown fields, so typing mistakes surface', () => {
    expect(() => buildTicket(office, { ...ticket, golas: [] })).toThrow('golas')
    expect(() => buildTicket({ ...office, cabels: [] }, ticket)).toThrow('cabels')
  })
})
