import { describe, expect, it } from 'vitest'
import { findLinkLight } from './activity.ts'
import { createInitialState, type Scenario } from './model.ts'
import {
  at,
  fibre,
  office,
  patch,
  poweredOffice,
  withCables,
  withDevice,
  workstation,
} from './test-support/scenario.ts'

const light = (scenario: Scenario, deviceId: string, portId: string) =>
  findLinkLight(createInitialState(scenario), at(deviceId, portId))

describe('findLinkLight', () => {
  it('is off without a connection', () => {
    expect(light(office, 'switch', '4')).toBe('off')

    expect(
      light(withCables(office, patch('c-router', 'rack', at('switch', '2'), null)), 'switch', '2'),
    ).toBe('off')
  })

  it('is off at both ends when one device has no power', () => {
    const dark = withDevice(poweredOffice, 'pc-a', { on: false })

    expect([light(poweredOffice, 'switch', '1'), light(dark, 'switch', '1')]).toEqual([
      'light',
      'off',
    ])

    expect(light(dark, 'pc-a', 'lan')).toBe('off')
  })

  it('blinks on the line to the internet for everybody behind the router', () => {
    expect([light(office, 'router', 'wan'), light(office, 'ont', 'lan')]).toEqual(['busy', 'busy'])

    const alone = withCables(office, patch('c-pc-b', 'rack', null, null))
    expect(light(alone, 'router', 'wan')).toBe('light')
    const noOffice = withCables(office, patch('c-router', 'rack', null, null))
    expect(light(noOffice, 'router', 'wan')).toBe('idle')
  })

  it('stays on without traffic when the ONT has lost the signal of the provider', () => {
    const lost = withCables(office, fibre('c-fibre', 'rack', at('fibre-entry', 'fibre'), null))
    expect([light(lost, 'router', 'wan'), light(lost, 'ont', 'lan')]).toEqual(['idle', 'idle'])
  })

  it('is off for a device that does not exist', () =>
    expect(light(office, 'nope', '1')).toBe('off'))

  it('is the same at both ends of a line', () => {
    expect([light(office, 'pc-a', 'lan'), light(office, 'switch', '1')]).toEqual(['light', 'light'])
    expect([light(office, 'switch', '2'), light(office, 'router', 'lan')]).toEqual(['busy', 'busy'])
  })

  it('calms down on the router line when only one computer is left', () => {
    const alone = withCables(office, patch('c-pc-b', 'rack', at('pc-b', 'lan'), null))
    expect(light(alone, 'router', 'lan')).toBe('light')
  })

  it('is idle when the computer cannot reach its gateway', () => {
    const noRouter = withCables(office, patch('c-router', 'rack', at('switch', '2'), null))
    expect(light(noRouter, 'pc-a', 'lan')).toBe('idle')
  })

  it('is idle when the computer has no usable gateway', () => {
    const none = withDevice(office, 'pc-a', workstation('pc-a', 'office', '192.168.1.10'))

    const malformed = withDevice(
      office,
      'pc-a',
      workstation('pc-a', 'office', '192.168.1.10', 'oops'),
    )

    const unconfigured = withDevice(office, 'pc-a', { network: undefined })

    for (const scenario of [none, malformed, unconfigured]) {
      expect(light(scenario, 'pc-a', 'lan')).toBe('idle')
    }
  })
})
