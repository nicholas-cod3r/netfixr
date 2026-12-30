import type { NetworkInfo } from '@netfixr/engine'
import { describe, expect, it } from 'vitest'
import { formatResult } from './format.ts'

const ping = { type: 'ping', source: '192.168.1.10', target: '8.8.8.8' } as const

describe('formatResult', () => {
  it.each([
    ['reply', 'Reply from 8.8.8.8: bytes=32 time<1ms TTL=64'],
    ['timedOut', 'Request timed out.'],
    ['hostUnreachable', 'Reply from 192.168.1.10: Destination host unreachable.'],
    ['transmitFailed', 'PING: transmit failed. General failure.'],
  ] as const)('prints four lines for a ping with %s', (outcome, line) =>
    expect(formatResult({ ...ping, outcome })).toEqual([
      'Pinging 8.8.8.8 with 32 bytes of data:',
      line,
      line,
      line,
      line,
    ]),
  )

  it('names the host it could not find', () =>
    expect(formatResult({ type: 'unknownHost', host: 'router' })[0]).toContain(
      'could not find host router',
    ))

  it.each([
    ['ping', 'Usage: ping <address>'],
    ['ipconfig', 'Usage: ipconfig'],
  ] as const)('prints the usage of %s', (command, line) =>
    expect(formatResult({ type: 'usage', command })).toEqual([line]),
  )

  describe('for ipconfig', () => {
    const network = { ip: '192.168.1.10', mask: '255.255.255.0', gateway: '192.168.1.1' }

    const print = (status: NetworkInfo['status']) =>
      formatResult({ type: 'ipconfig', network: { ...network, status } }).slice(2)

    it('prints the settings below each other', () =>
      expect(print('connected')).toEqual([
        '   IPv4 Address . . . . . . . . . . : 192.168.1.10',
        '   Subnet Mask . . . . . . . . . . .: 255.255.255.0',
        '   Default Gateway . . . . . . . . .: 192.168.1.1',
      ]))

    it('marks an address that another device has as well', () =>
      expect(print('conflict')[0]).toContain('192.168.1.10(Duplicate)'))

    it('prints no address without a cable', () =>
      expect(print('disconnected')).toEqual([
        '   Media State . . . . . . . . . . .: Media disconnected',
      ]))
  })

  it('lists the commands', () =>
    expect(formatResult({ type: 'help' }).join('\n')).toMatch(/help[^]*ipconfig[^]*ping/))

  it('quotes an unknown command', () =>
    expect(formatResult({ type: 'unknownCommand', name: 'foo' })[0]).toMatch(
      /^'foo' is not recognized/,
    ))
})
