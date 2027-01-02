import type { Cable, Connector, Device, DeviceKind, Port, PortRef, Scenario } from '../model.ts'

export const at = (deviceId: string, portId: string): PortRef => ({ deviceId, portId })

export const workstation = (id: string, roomId: string, ip: string, gateway?: string): Device => ({
  id,
  kind: 'workstation',
  roomId,
  label: id,
  ports: [{ id: 'lan', label: 'LAN' }],
  // Of the last part of the address, so that they are different.
  mac: `02:00:00:00:00:${ip.split('.')[3]!.padStart(2, '0').slice(-2)}`,
  network: gateway === undefined ? { ip, prefix: 24 } : { ip, prefix: 24, gateway, dns: [gateway] },
})

/** Has to be connected by the tests that need it. */
export const printer: Device = {
  id: 'printer',
  kind: 'printer',
  roomId: 'rack',
  label: 'printer',
  ports: [{ id: 'lan', label: 'LAN' }],
  network: { ip: '192.168.1.30', prefix: 24 },
  mac: '02:00:00:00:00:30',
}

/** Half of a cable tester; in the bag when there is no room. */
export const tester = (kind: DeviceKind, roomId?: string): Device => ({
  id: kind,
  kind,
  roomId,
  label: kind,
  ports: [{ id: 'rj45', label: 'RJ45' }],
})

/** The player's own computer with two systems, switched off; in the bag when there is no room. */
export const laptop = (roomId?: string): Device => ({
  id: 'laptop',
  kind: 'laptop',
  roomId,
  label: 'NB',
  ports: [{ id: 'lan', label: 'LAN' }],
  mac: '02:00:00:00:00:77',
  system: 'windows',
  automatic: true,
  otherSystem: { system: 'linux', automatic: true },
  on: false,
})

export const patch = (id: string, roomId: string, a: PortRef | null, b: PortRef | null): Cable => ({
  id,
  kind: 'patch',
  roomId,
  ends: [a, b],
})

export const fibre = (id: string, roomId: string, a: PortRef | null, b: PortRef | null): Cable => ({
  ...patch(id, roomId, a, b),
  kind: 'fibre',
})

/** In the bag when there is no room. */
export const spareCable = (roomId?: string): Cable => ({
  id: 'spare',
  kind: 'patch',
  spare: true,
  roomId,
  ends: [null, null],
})

/** pc-a -- socket ==wall== panel -- switch -- router (internet), and pc-b straight on the switch. */
export const office: Scenario = {
  id: 'office',
  version: 3,
  officeVersion: 5,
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
      ports: [
        { id: 'lan', label: 'LAN' },
        { id: 'wan', label: 'WAN', wan: true },
      ],
      network: { ip: '192.168.1.1', prefix: 24 },
      router: {
        internetIp: '198.51.100.24',
        dhcp: { enabled: false, first: '192.168.1.100', last: '192.168.1.102' },
        reservations: [],
        leases: [],
      },
    },
    {
      id: 'ont',
      kind: 'ont',
      roomId: 'rack',
      label: 'ONT',
      ports: [
        { id: 'lan', label: 'LAN' },
        { id: 'pon', label: 'PON', connector: 'sc' },
      ],
    },
    {
      id: 'fibre-entry',
      kind: 'fibreEntry',
      roomId: 'rack',
      label: 'F1',
      ports: [{ id: 'fibre', label: 'FIBRE', connector: 'captive' }],
    },
    workstation('pc-b', 'rack', '192.168.1.20', '192.168.1.1'),
  ],
  cables: [
    { id: 'wall', kind: 'fixed', ends: [at('socket', 'back'), at('panel', 'back')] },
    patch('c-pc', 'office', at('pc-a', 'lan'), at('socket', 'front')),
    patch('c-panel', 'rack', at('panel', 'front'), at('switch', '1')),
    patch('c-router', 'rack', at('switch', '2'), at('router', 'lan')),
    patch('c-wan', 'rack', at('router', 'wan'), at('ont', 'lan')),
    fibre('c-fibre', 'rack', at('fibre-entry', 'fibre'), at('ont', 'pon')),
    patch('c-pc-b', 'rack', at('pc-b', 'lan'), at('switch', '3')),
    patch('c-spare', 'rack', null, null),
  ],
  goals: [{ type: 'canReach', deviceId: 'pc-a', target: '8.8.8.8' }],
  hints: [
    { id: 'link', until: [{ type: 'hasLink', deviceId: 'pc-a' }] },
    { id: 'internet', until: [{ type: 'canReach', deviceId: 'pc-a', target: '8.8.8.8' }] },
  ],
}

const inlet: Port = { id: 'ac', label: 'AC', connector: 'inlet' }

const outlets = (connector: Connector): readonly Port[] =>
  ['1', '2'].map((id) => ({ id, label: id, connector }))

export const power = (id: string, roomId: string, a: PortRef | null, b: PortRef | null): Cable => ({
  ...patch(id, roomId, a, b),
  kind: 'power',
})

export const cord = (id: string, roomId: string, a: PortRef | null, b: PortRef | null): Cable => ({
  ...patch(id, roomId, a, b),
  kind: 'cord',
})

/**
 * The same office with electricity: pc-a is on a wall outlet, the switch and the router are on a power
 * strip behind a UPS, and the ONT is on a wall outlet. pc-b needs none.
 */
export const poweredOffice: Scenario = {
  ...office,
  devices: [
    ...office.devices.map((device) => {
      switch (device.id) {
        case 'pc-a':
          return { ...device, on: true, ports: [...device.ports, inlet] }
        case 'switch':
        case 'router':
        case 'ont':
          return { ...device, ports: [...device.ports, inlet] }
        default:
          return device
      }
    }),
    {
      id: 'outlet-a',
      kind: 'powerOutlet',
      roomId: 'office',
      label: 'E1',
      ports: outlets('schuko'),
    },
    { id: 'outlet-b', kind: 'powerOutlet', roomId: 'rack', label: 'E2', ports: outlets('schuko') },
    {
      id: 'ups',
      kind: 'ups',
      roomId: 'rack',
      label: 'UPS',
      on: true,
      ports: [inlet, ...outlets('c13')],
    },
    {
      id: 'strip',
      kind: 'powerStrip',
      roomId: 'rack',
      label: 'PS',
      on: true,
      ports: [{ ...inlet, connector: 'captive' }, ...outlets('schuko')],
    },
  ],
  cables: [
    ...office.cables,
    power('p-pc', 'office', at('outlet-a', '1'), at('pc-a', 'ac')),
    power('p-ups', 'rack', at('outlet-b', '1'), at('ups', 'ac')),
    cord('j-strip', 'rack', at('ups', '1'), at('strip', 'ac')),
    power('p-switch', 'rack', at('strip', '1'), at('switch', 'ac')),
    power('p-router', 'rack', at('strip', '2'), at('router', 'ac')),
    power('p-ont', 'rack', at('outlet-b', '2'), at('ont', 'ac')),
  ],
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
