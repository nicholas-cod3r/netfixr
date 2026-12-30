import { describe, expect, it } from 'vitest'
import { readNetworkSettings, type NetworkInput } from './network-settings.ts'

const input: NetworkInput = { ip: '192.168.1.22', mask: '255.255.255.0', gateway: '192.168.1.1' }
const read = (change: Partial<NetworkInput>) => readNetworkSettings({ ...input, ...change })

describe('readNetworkSettings', () => {
  it('reads the settings', () =>
    expect(read({})).toEqual({
      ok: true,
      value: { ip: '192.168.1.22', prefix: 24, gateway: '192.168.1.1' },
    }))

  it('ignores spaces around them and leading zeros', () =>
    expect(
      read({ ip: ' 192.168.001.022', mask: '255.255.255.0 ', gateway: ' 192.168.1.01 ' }),
    ).toEqual(read({})))

  it('needs no gateway', () =>
    expect(read({ gateway: ' ' })).toEqual({ ok: true, value: { ip: '192.168.1.22', prefix: 24 } }))

  it('accepts settings that do not fit together, as a real computer would', () => {
    expect(read({ gateway: '10.0.0.1' }).ok).toBe(true)
    expect(read({ ip: '8.8.8.8' }).ok).toBe(true)
  })

  it.each([
    [{ ip: '' }, 'invalidIp'],
    [{ ip: '192.168.1' }, 'invalidIp'],
    [{ ip: '127.0.0.1' }, 'invalidIp'],
    [{ ip: '224.0.0.1' }, 'invalidIp'],
    [{ mask: '255.255.0.255' }, 'invalidMask'],
    [{ ip: '192.168.1.0' }, 'reservedIp'],
    [{ ip: '192.168.1.255' }, 'reservedIp'],
    [{ mask: '255.255.255.255' }, 'reservedIp'],
    [{ gateway: 'router' }, 'invalidGateway'],
    [{ gateway: '0.0.0.0' }, 'invalidGateway'],
  ])('refuses %j with %s', (change, error) => expect(read(change)).toEqual({ ok: false, error }))
})
