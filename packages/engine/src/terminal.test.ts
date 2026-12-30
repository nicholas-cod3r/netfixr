import { describe, expect, it } from 'vitest'
import { createInitialState, type Device } from './model.ts'
import { execute } from './terminal.ts'
import { office } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

const state = createInitialState(office)
const pc = findDevice(state, 'pc-a') as Device

describe('execute', () => {
  it('pings an address', () =>
    expect(execute(state, pc, 'ping 192.168.1.1')).toEqual({
      type: 'ping',
      source: '192.168.1.10',
      target: '192.168.1.1',
      outcome: 'reply',
    }))

  it('shows the network settings', () =>
    expect(execute(state, pc, 'ipconfig')).toEqual({
      type: 'ipconfig',
      network: {
        ip: '192.168.1.10',
        mask: '255.255.255.0',
        gateway: '192.168.1.1',
        status: 'connected',
      },
    }))

  it('explains the usage of ipconfig', () =>
    expect(execute(state, pc, 'ipconfig /all')).toEqual({ type: 'usage', command: 'ipconfig' }))

  it('ignores case and extra spaces', () =>
    expect(execute(state, pc, '  PING   192.168.1.1 ')).toMatchObject({
      type: 'ping',
      outcome: 'reply',
    }))

  it('has no source address without network settings', () =>
    expect(execute(state, { ...pc, network: undefined }, 'ping 192.168.1.1')).toMatchObject({
      source: null,
      outcome: 'transmitFailed',
    }))

  it.each(['ping', 'ping 1.1.1.1 2.2.2.2'])('explains the usage for "%s"', (input) =>
    expect(execute(state, pc, input)).toEqual({ type: 'usage', command: 'ping' }),
  )

  it('does not know host names', () =>
    expect(execute(state, pc, 'ping router')).toEqual({ type: 'unknownHost', host: 'router' }))

  it('offers help', () => expect(execute(state, pc, 'help')).toEqual({ type: 'help' }))

  it('reports unknown commands as typed', () =>
    expect(execute(state, pc, 'Format C:')).toEqual({ type: 'unknownCommand', name: 'Format' }))
})
