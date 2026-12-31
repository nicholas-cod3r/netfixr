import { describe, expect, it } from 'vitest'
import { createInitialState, type Device, type Scenario } from './model.ts'
import { describeNetwork } from './network-info.ts'
import { at, office, patch, withCables, withDevice } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

/** The office with other network settings on pc-a. */
const configured = (ip: string, prefix: number, gateway?: string): Scenario =>
  withDevice(office, 'pc-a', { network: { ip, prefix, gateway } })

const unplugged = withCables(office, patch('c-pc', 'office', at('pc-a', 'lan'), null))

describe('describeNetwork', () => {
  const describePc = (scenario: Scenario) => {
    const state = createInitialState(scenario)
    return describeNetwork(state, findDevice(state, 'pc-a') as Device)
  }

  it('shows the settings', () =>
    expect(describePc(office)).toEqual({
      mac: '02:00:00:00:00:10',
      automatic: false,
      ip: '192.168.1.10',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: ['192.168.1.1'],
      status: 'connected',
    }))

  it('tells whether the settings are automatic', () =>
    expect(describePc(withDevice(office, 'pc-a', { automatic: true })).automatic).toBe(true))

  it('leaves empty what is not set', () => {
    expect(describePc(configured('192.168.1.10', 24)).gateway).toBe('')

    expect(describePc(withDevice(office, 'pc-a', { network: undefined }))).toEqual({
      mac: '02:00:00:00:00:10',
      automatic: false,
      ip: '',
      mask: '',
      gateway: '',
      dns: [],
      status: 'noInternet',
    })
  })

  it('tells about a missing link, a conflict and a missing internet connection', () => {
    expect(describePc(configured('192.168.10.10', 24, '192.168.10.1')).status).toBe('noInternet')
    expect(describePc(unplugged).status).toBe('disconnected')
    expect(describePc(configured('192.168.1.20', 24)).status).toBe('conflict')
  })

  it('counts names that cannot be found as a missing internet connection', () => {
    const withServers = (...dns: string[]) =>
      withDevice(office, 'pc-a', {
        network: { ip: '192.168.1.10', prefix: 24, gateway: '192.168.1.1', dns },
      })

    expect(describePc(withServers('192.168.1.99')).status).toBe('noInternet')
    expect(describePc(withServers('192.168.1.99', '1.1.1.1')).status).toBe('connected')
  })
})
