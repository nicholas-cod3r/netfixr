import { describe, expect, it } from 'vitest'
import type { RouterSettings } from './model.ts'
import { readRouterSettings, type RouterInput } from './router-settings.ts'

const macs = ['02:00:00:00:00:0A', '02:00:00:00:00:0B'] as const

const current: RouterSettings = {
  internetIp: '198.51.100.24',
  dhcp: { enabled: true, first: '192.168.1.10', last: '192.168.1.20' },
  reservations: [{ mac: macs[0], ip: '192.168.1.10' }],
  leases: [{ mac: macs[1], name: 'Phone', ip: '192.168.1.11' }],
}

const input: RouterInput = {
  ip: '192.168.1.1',
  mask: '255.255.255.0',
  dhcp: true,
  first: '192.168.1.100',
  last: '192.168.1.199',
  reservations: [],
}

const read = (change: Partial<RouterInput>) => readRouterSettings({ ...input, ...change }, current)

describe('readRouterSettings', () => {
  it('reads the settings, whatever spaces and leading zeros there are', () =>
    expect(
      read({
        first: ' 192.168.001.100',
        reservations: [
          { mac: ' 02-00-00-00-00-0a', ip: '192.168.1.050 ' },
          { mac: ' ', ip: ' ' },
        ],
      }),
    ).toEqual({
      ok: true,
      value: {
        network: { ip: '192.168.1.1', prefix: 24 },
        router: {
          internetIp: '198.51.100.24',
          dhcp: { enabled: true, first: '192.168.1.100', last: '192.168.1.199' },
          reservations: [{ mac: macs[0], ip: '192.168.1.50' }],
          leases: current.leases,
        },
      },
    }))

  it('keeps the addresses as they were while none are given, even if they no longer fit', () =>
    expect(read({ ip: '10.0.0.1', dhcp: false, first: '', last: 'x' })).toEqual({
      ok: true,
      value: {
        network: { ip: '10.0.0.1', prefix: 24 },
        router: { ...current, dhcp: { ...current.dhcp, enabled: false } },
      },
    }))

  it('accepts a range of a single address', () =>
    expect(read({ last: '192.168.1.100' }).ok).toBe(true))

  const reserve = (...addresses: string[]) => ({
    reservations: addresses.map((ip, index) => ({ mac: macs[index]!, ip })),
  })

  it.each([
    [{ ip: '192.168.1' }, 'invalidIp'],
    [{ mask: '24' }, 'invalidMask'],
    [{ ip: '192.168.1.0' }, 'reservedIp'],
    [{ first: '' }, 'invalidRange'],
    [{ first: '192.168.2.100' }, 'invalidRange'],
    [{ last: '192.168.1.255' }, 'invalidRange'],
    [{ last: '192.168.1.99' }, 'invalidRange'],
    [{ ip: '10.0.0.1' }, 'invalidRange'],
    [{ reservations: [{ mac: '', ip: '192.168.1.5' }] }, 'invalidMac'],
    [{ reservations: [{ mac: 'x', ip: '192.168.1.5' }] }, 'invalidMac'],
    [
      {
        reservations: [
          { mac: macs[0], ip: '192.168.1.5' },
          { mac: macs[0].toLowerCase(), ip: '192.168.1.6' },
        ],
      },
      'invalidMac',
    ],
    [reserve(''), 'invalidReservation'],
    [reserve('x'), 'invalidReservation'],
    [reserve('192.168.2.5'), 'invalidReservation'],
    [reserve('192.168.1.1'), 'invalidReservation'],
    [reserve('192.168.1.5', '192.168.1.5'), 'invalidReservation'],
  ])('refuses %j with %s', (change, error) => expect(read(change)).toEqual({ ok: false, error }))
})
