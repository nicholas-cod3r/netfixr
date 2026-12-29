import type { Cable, Device, Scenario } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { findReferenceErrors, scenarioSchema } from './schema.ts'

const pc = (id: string, roomId = 'a'): Device => ({
  id,
  kind: 'workstation',
  roomId,
  label: id,
  ports: [{ id: 'lan', label: 'LAN' }],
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

describe('scenarioSchema', () => {
  it('accepts a valid scenario', () => expect(scenarioSchema.safeParse(valid).success).toBe(true))

  it('reports reference errors', () => {
    const result = scenarioSchema.safeParse({ ...valid, startRoomId: 'x' })

    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'startRoomId: unknown room x',
    ])
  })

  it('rejects unknown fields, so typing mistakes surface', () =>
    expect(scenarioSchema.safeParse({ ...valid, golas: [] }).success).toBe(false))
})
