import { describe, expect, it } from 'vitest'
import { parseIp } from './address.ts'
import { createInitialState, type Device, type PingOutcome, type Scenario } from './model.ts'
import { ping } from './network.ts'
import { at, office, patch, withCables, withDevice, workstation } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const pingFrom = (scenario: Scenario, target: string, deviceId = 'pc-a'): PingOutcome => {
  const state = createInitialState(scenario)
  return ping(state, findDevice(state, deviceId) as Device, parseIp(target) as number)
}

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
    expect(pingFrom(withDevice(office, 'router', { internetUplink: false }), '8.8.8.8')).toBe(
      'timedOut',
    )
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
