import { parseIp } from './address.ts'
import type { Device, GameState, TerminalResult } from './model.ts'
import { describeNetwork, ping } from './network.ts'

export const execute = (state: GameState, device: Device, input: string): TerminalResult => {
  const [name = '', ...args] = input.trim().split(/\s+/)

  switch (name.toLowerCase()) {
    case 'help':
      return { type: 'help' }

    case 'ipconfig':
      return args.length > 0
        ? { type: 'usage', command: 'ipconfig' }
        : { type: 'ipconfig', network: describeNetwork(state, device) }

    case 'ping': {
      const [target] = args

      if (target === undefined || args.length > 1) {
        return { type: 'usage', command: 'ping' }
      }

      const address = parseIp(target)

      if (address === null) {
        return { type: 'unknownHost', host: target }
      }

      return {
        type: 'ping',
        source: device.network?.ip ?? null,
        target,
        outcome: ping(state, device, address),
      }
    }

    default:
      return { type: 'unknownCommand', name }
  }
}
