import type { TerminalResult } from '@netfixr/engine'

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

/** The simulated system speaks English in every language of the game, as a real one often would. */
export const formatResult = (result: TerminalResult): readonly string[] => {
  switch (result.type) {
    case 'ping':
      return [
        `Pinging ${result.target} with 32 bytes of data:`,
        ...Array<string>(PACKETS).fill(pingLine(result)),
      ]
    case 'unknownHost':
      return [
        `Ping request could not find host ${result.host}. Please check the name and try again.`,
      ]
    case 'usage':
      return ['Usage: ping <address>']
    case 'help':
      return [
        'help            Lists the available commands.',
        'ping <address>  Checks whether an address can be reached.',
      ]
    case 'unknownCommand':
      return [`'${result.name}' is not recognized as an internal or external command.`]
  }
}
