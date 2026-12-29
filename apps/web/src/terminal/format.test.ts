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

  it('prints the usage', () =>
    expect(formatResult({ type: 'usage', command: 'ping' })).toEqual(['Usage: ping <address>']))

  it('lists the commands', () =>
    expect(formatResult({ type: 'help' }).join('\n')).toMatch(/help[^]*ping/))

  it('quotes an unknown command', () =>
    expect(formatResult({ type: 'unknownCommand', name: 'foo' })[0]).toMatch(
      /^'foo' is not recognized/,
    ))
})
