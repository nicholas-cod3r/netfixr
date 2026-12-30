import type { NetworkInfo, TerminalResult } from '@netfixr/engine'

const PACKETS = 4

const pingLine = (result: Extract<TerminalResult, { type: 'ping' }>): string => {
  switch (result.outcome) {
    case 'reply':
      return `Reply from ${result.target}: bytes=32 time<1ms TTL=64`
    case 'timedOut':
      return 'Request timed out.'
    case 'hostUnreachable':
      return `Reply from ${result.source}: Destination host unreachable.`
    case 'transmitFailed':
      return 'PING: transmit failed. General failure.'
  }
}

const field = (name: string, value: string): string => `   ${`${name} `.padEnd(33, '. ')}: ${value}`

const networkLines = ({ ip, mask, gateway, status }: NetworkInfo): readonly string[] =>
  status === 'disconnected'
    ? [field('Media State', 'Media disconnected')]
    : [
        field('IPv4 Address', status === 'conflict' ? `${ip}(Duplicate)` : ip),
        field('Subnet Mask', mask),
        field('Default Gateway', gateway),
      ]

/** The simulated system speaks English in every language of the game, as a real one often would. */
export const formatResult = (result: TerminalResult): readonly string[] => {
  switch (result.type) {
    case 'ping':
      return [
        `Pinging ${result.target} with 32 bytes of data:`,
        ...Array<string>(PACKETS).fill(pingLine(result)),
      ]
    case 'ipconfig':
      return ['Ethernet adapter Ethernet:', '', ...networkLines(result.network)]
    case 'unknownHost':
      return [
        `Ping request could not find host ${result.host}. Please check the name and try again.`,
      ]
    case 'usage':
      return [result.command === 'ping' ? 'Usage: ping <address>' : 'Usage: ipconfig']
    case 'help':
      return [
        'help            Lists the available commands.',
        'ipconfig        Shows the network settings of this computer.',
        'ping <address>  Checks whether an address can be reached.',
      ]
    case 'unknownCommand':
      return [`'${result.name}' is not recognized as an internal or external command.`]
  }
}
