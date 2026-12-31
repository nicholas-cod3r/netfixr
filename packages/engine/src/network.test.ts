import { describe, expect, it } from 'vitest'
import { parseIp } from './address.ts'
import { createInitialState, type Device, type PingOutcome, type Scenario } from './model.ts'
import { findGateway, ping } from './network.ts'
import {
  at,
  fibre,
  office,
  patch,
  power,
  poweredOffice,
  withCables,
  withDevice,
  workstation,
} from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const pingFrom = (scenario: Scenario, target: string, deviceId = 'pc-a'): PingOutcome => {
  const state = createInitialState(scenario)
  return ping(state, findDevice(state, deviceId) as Device, parseIp(target) as number)
}

/** The office with other network settings on pc-a. */
const configured = (ip: string, prefix: number, gateway?: string): Scenario =>
  withDevice(office, 'pc-a', { network: { ip, prefix, gateway } })

const unplugged = withCables(office, patch('c-pc', 'office', at('pc-a', 'lan'), null))
const noRouter = withCables(office, patch('c-router', 'rack', at('switch', '2'), null))

describe('ping on the local network', () => {
  it('reaches another device', () => expect(pingFrom(office, '192.168.1.20')).toBe('reply'))
  it('reaches itself', () => expect(pingFrom(office, '192.168.1.10')).toBe('reply'))

  it('gets no answer from an unused address', () =>
    expect(pingFrom(office, '192.168.1.99')).toBe('hostUnreachable'))

  it('cannot send without a link', () =>
    expect(pingFrom(unplugged, '192.168.1.20')).toBe('transmitFailed'))

  it('cannot send to an unusable address', () =>
    expect(pingFrom(office, '224.0.0.1')).toBe('transmitFailed'))

  it('reaches loopback even when unplugged', () =>
    expect(pingFrom(unplugged, '127.0.0.1')).toBe('reply'))
})

describe('ping without a usable own address', () => {
  it('fails without network settings', () => {
    expect(pingFrom(withDevice(office, 'pc-a', { network: undefined }), '192.168.1.1')).toBe(
      'transmitFailed',
    )
  })

  it('fails with a malformed address', () => {
    const broken = withDevice(office, 'pc-a', { network: { ip: 'oops', prefix: 24 } })
    expect(pingFrom(broken, '192.168.1.1')).toBe('transmitFailed')
  })
})

describe('ping beyond the local network', () => {
  it('reaches the internet through the router', () =>
    expect(pingFrom(office, '8.8.8.8')).toBe('reply'))

  it('times out for a foreign private address', () =>
    expect(pingFrom(office, '10.0.0.5')).toBe('timedOut'))

  it('times out when the router has no uplink', () => {
    const cut = withCables(office, patch('c-wan', 'rack', at('router', 'wan'), null))
    expect(pingFrom(cut, '8.8.8.8')).toBe('timedOut')
  })

  it('times out when the box of the provider has no power, while the local network works', () => {
    const dark = withCables(poweredOffice, power('p-ont', 'rack', null, at('ont', 'ac')))
    expect(pingFrom(poweredOffice, '8.8.8.8')).toBe('reply')
    expect(pingFrom(dark, '8.8.8.8')).toBe('timedOut')
    expect(pingFrom(dark, '192.168.1.1')).toBe('reply')
  })

  it('times out when the optical cable is pulled out', () => {
    const loose = fibre('c-fibre', 'rack', at('fibre-entry', 'fibre'), null)
    expect(pingFrom(withCables(office, loose), '8.8.8.8')).toBe('timedOut')
  })

  it('times out when the cables of the router lead to the wrong places', () => {
    const toSwitch = withCables(
      office,
      patch('c-wan', 'rack', at('router', 'wan'), at('switch', '4')),
    )

    expect(pingFrom(toSwitch, '8.8.8.8')).toBe('timedOut')

    const swapped = withCables(
      office,
      patch('c-wan', 'rack', at('router', 'lan'), at('ont', 'lan')),
      patch('c-router', 'rack', at('switch', '2'), at('router', 'wan')),
    )

    expect(pingFrom(swapped, '8.8.8.8')).toBe('hostUnreachable')
  })

  it('fails without a gateway', () => {
    expect(
      pingFrom(
        withDevice(office, 'pc-a', workstation('pc-a', 'office', '192.168.1.10')),
        '8.8.8.8',
      ),
    ).toBe('transmitFailed')
  })

  it('cannot find a disconnected gateway', () =>
    expect(pingFrom(noRouter, '8.8.8.8')).toBe('hostUnreachable'))
})

describe('ping with wrong settings', () => {
  const router = '192.168.1.1'

  it('finds neither the gateway of another office nor the devices of this one', () => {
    const moved = configured('192.168.10.10', 24, '192.168.10.1')

    for (const target of ['8.8.8.8', router, '192.168.1.20']) {
      expect(pingFrom(moved, target)).toBe('hostUnreachable')
    }
  })

  it('cannot use a gateway outside of its own subnet', () => {
    expect(pingFrom(configured('192.168.10.10', 24, router), '8.8.8.8')).toBe('hostUnreachable')
    expect(pingFrom(configured('192.168.1.130', 25, router), '8.8.8.8')).toBe('hostUnreachable')
  })

  it('gets no answer when the others do not count it to their subnet', () => {
    const wide = configured('192.168.10.10', 16, router)

    for (const target of ['8.8.8.8', router, '192.168.1.20']) {
      expect(pingFrom(wide, target)).toBe('timedOut')
    }
  })

  it('works with a wider mask as long as the address fits', () =>
    expect(pingFrom(configured('192.168.1.10', 16, router), '8.8.8.8')).toBe('reply'))

  it('cannot be its own gateway', () =>
    expect(pingFrom(configured('192.168.1.10', 24, '192.168.1.10'), '8.8.8.8')).toBe(
      'hostUnreachable',
    ))
})

describe('two devices with the same address', () => {
  const twins = configured('192.168.1.20', 24, '192.168.1.1')

  it('can both send nothing', () => {
    expect(pingFrom(twins, '192.168.1.1')).toBe('transmitFailed')
    expect(pingFrom(twins, '192.168.1.1', 'pc-b')).toBe('transmitFailed')
  })

  it('cannot be reached by others', () => {
    const third = workstation('pc-c', 'rack', '192.168.1.30', '192.168.1.1')

    const scenario = withCables(
      { ...twins, devices: [...twins.devices, third] },
      patch('c-pc-c', 'rack', at('pc-c', 'lan'), at('switch', '4')),
    )

    expect(pingFrom(scenario, '192.168.1.20', 'pc-c')).toBe('hostUnreachable')
    expect(pingFrom(scenario, '192.168.1.1', 'pc-c')).toBe('reply')
  })

  it('do not disturb each other when one of them is unplugged', () =>
    expect(
      pingFrom(withCables(twins, patch('c-pc-b', 'rack', at('pc-b', 'lan'), null)), '8.8.8.8'),
    ).toBe('reply'))
})

describe('findGateway', () => {
  const gatewayOf = (scenario: Scenario) => {
    const state = createInitialState(scenario)
    return findGateway(state, findDevice(state, 'pc-a') as Device)?.id
  }

  it('finds the router', () => expect(gatewayOf(office)).toBe('router'))

  it('finds nothing without a gateway that answers', () => {
    expect(gatewayOf(configured('192.168.1.10', 24))).toBeUndefined()
    expect(gatewayOf(configured('192.168.1.10', 24, '192.168.1.99'))).toBeUndefined()
    expect(gatewayOf(configured('192.168.10.10', 16, '192.168.1.1'))).toBeUndefined()
    expect(gatewayOf(withDevice(office, 'pc-a', { network: undefined }))).toBeUndefined()
  })
})
