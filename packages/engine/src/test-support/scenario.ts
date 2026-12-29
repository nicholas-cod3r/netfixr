import type { Cable, Device, PortRef, Scenario } from '../model.ts'

export const at = (deviceId: string, portId: string): PortRef => ({ deviceId, portId })

export const workstation = (id: string, roomId: string, ip: string, gateway?: string): Device => ({
  id,
  kind: 'workstation',
  roomId,
  label: id,
  ports: [{ id: 'lan', label: 'LAN' }],
  network: gateway === undefined ? { ip, prefix: 24 } : { ip, prefix: 24, gateway },
})

export const patch = (id: string, roomId: string, a: PortRef | null, b: PortRef | null): Cable => ({
  id,
  kind: 'patch',
  roomId,
  ends: [a, b],
})

/** pc-a -- socket ==wall== panel -- switch -- router (internet), and pc-b straight on the switch. */
export const office: Scenario = {
  id: 'office',
  version: 3,
  startRoomId: 'office',
  rooms: [{ id: 'office' }, { id: 'rack' }],
  devices: [
    workstation('pc-a', 'office', '192.168.1.10', '192.168.1.1'),
    {
      id: 'socket',
      kind: 'wallSocket',
      roomId: 'office',
      label: 'W1',
      ports: [
        { id: 'front', label: 'W1', through: 'back' },
        { id: 'back', label: 'W1', through: 'front', concealed: true },
      ],
    },
    {
      id: 'panel',
      kind: 'patchPanel',
      roomId: 'rack',
      label: 'P1',
      ports: [
        { id: 'front', label: 'W1', through: 'back' },
        { id: 'back', label: 'W1', through: 'front', concealed: true },
      ],
    },
    {
      id: 'switch',
      kind: 'switch',
      roomId: 'rack',
      label: 'SW',
      ports: ['1', '2', '3', '4'].map((id) => ({ id, label: id })),
    },
    {
      id: 'router',
      kind: 'router',
      roomId: 'rack',
      label: 'RT',
      ports: [{ id: 'lan', label: 'LAN' }],
      network: { ip: '192.168.1.1', prefix: 24 },
      internetUplink: true,
    },
    workstation('pc-b', 'rack', '192.168.1.20', '192.168.1.1'),
  ],
  cables: [
    { id: 'wall', kind: 'fixed', ends: [at('socket', 'back'), at('panel', 'back')] },
    patch('c-pc', 'office', at('pc-a', 'lan'), at('socket', 'front')),
    patch('c-panel', 'rack', at('panel', 'front'), at('switch', '1')),
    patch('c-router', 'rack', at('switch', '2'), at('router', 'lan')),
    patch('c-pc-b', 'rack', at('pc-b', 'lan'), at('switch', '3')),
    patch('c-spare', 'rack', null, null),
  ],
  goals: [{ type: 'canReach', deviceId: 'pc-a', target: '8.8.8.8' }],
}

export const withDevice = (scenario: Scenario, id: string, change: Partial<Device>): Scenario => ({
  ...scenario,
  devices: scenario.devices.map((device) => (device.id === id ? { ...device, ...change } : device)),
})

export const withCables = (scenario: Scenario, ...cables: Cable[]): Scenario => ({
  ...scenario,
  cables: [
    ...scenario.cables.filter((old) => !cables.some((cable) => cable.id === old.id)),
    ...cables,
  ],
})
