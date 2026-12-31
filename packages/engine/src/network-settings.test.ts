import { describe, expect, it } from 'vitest'
import { readNetworkSettings, type NetworkInput } from './network-settings.ts'

const input: NetworkInput = {
  automatic: false,
  ip: '192.168.1.22',
  mask: '255.255.255.0',
  gateway: '192.168.1.1',
  preferredDns: '192.168.1.1',
  alternateDns: '',
}

const read = (change: Partial<NetworkInput>) => readNetworkSettings({ ...input, ...change })

describe('readNetworkSettings', () => {
  it('reads the settings', () =>
    expect(read({})).toEqual({
      ok: true,
      value: { ip: '192.168.1.22', prefix: 24, gateway: '192.168.1.1', dns: ['192.168.1.1'] },
    }))

  it('ignores spaces around them and leading zeros', () =>
    expect(
      read({ ip: ' 192.168.001.022', mask: '255.255.255.0 ', gateway: ' 192.168.1.01 ' }),
    ).toEqual(read({})))

  it('needs neither a gateway nor a DNS server', () =>
    expect(read({ gateway: ' ', preferredDns: ' ' })).toEqual({
      ok: true,
      value: { ip: '192.168.1.22', prefix: 24, dns: [] },
    }))

  it('keeps the order of the DNS servers', () => {
    const servers = (preferredDns: string, alternateDns: string) => {
      const result = read({ preferredDns, alternateDns })
      return result.ok && result.value.dns
    }

    expect(servers('9.9.9.9', ' 8.8.8.8')).toEqual(['9.9.9.9', '8.8.8.8'])
    expect(servers('', '8.8.8.8')).toEqual(['8.8.8.8'])
  })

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
    [{ preferredDns: 'router' }, 'invalidDns'],
    [{ alternateDns: '8.8.8' }, 'invalidDns'],
  ])('refuses %j with %s', (change, error) => expect(read(change)).toEqual({ ok: false, error }))
})
