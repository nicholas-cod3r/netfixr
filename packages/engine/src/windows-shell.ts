import { formatIp, parseIp } from './address.ts'
import { dropAddress, isSelfAssigned, settleAddresses } from './dhcp.ts'
import type { Device, NetworkInfo, PingOutcome } from './model.ts'
import { askServer, resolve } from './names.ts'
import { describeNetwork } from './network-info.ts'
import { ping } from './network.ts'
import { PACKETS, print, type Outcome, type Shell, type ShellCommand } from './shell.ts'
import { findDevice } from './topology.ts'

/** The command prompt of the Windows computers. */

export const WINDOWS_PROMPT = 'C:\\>'

const pingLine = (outcome: PingOutcome, source: string | undefined, target: string): string => {
  switch (outcome) {
    case 'reply':
      return `Reply from ${target}: bytes=32 time<1ms TTL=64`
    case 'timedOut':
      return 'Request timed out.'
    case 'hostUnreachable':
      return `Reply from ${source}: Destination host unreachable.`
    case 'transmitFailed':
      return 'PING: transmit failed. General failure.'
  }
}

const runPing: ShellCommand = ({ state, device }, args) => {
  const [host] = args

  if (host === undefined || args.length > 1) {
    return print('Usage: ping <address or name>')
  }

  const target = resolve(state, device, host)

  if (target.type !== 'found') {
    return print(`Ping request could not find host ${host}. Please check the name and try again.`)
  }

  const ip = formatIp(target.address)
  const line = pingLine(ping(state, device, target.address), device.network?.ip, ip)
  return print(
    `Pinging ${parseIp(host) === null ? `${host} [${ip}]` : ip} with 32 bytes of data:`,
    ...Array<string>(PACKETS).fill(line),
  )
}

const field = (name: string, value: string): string => `   ${`${name} `.padEnd(33, '. ')}: ${value}`

const describeAdapter = (network: NetworkInfo, isDetailed: boolean): readonly string[] => {
  const { mac, automatic, ip, mask, gateway, dns, status } = network
  const title = ['Ethernet adapter Ethernet:', '']

  const details = isDetailed
    ? [
        field('Physical Address', mac.replaceAll(':', '-')),
        field('DHCP Enabled', automatic ? 'Yes' : 'No'),
      ]
    : []

  if (status === 'disconnected') {
    return [...title, field('Media State', 'Media disconnected'), ...details]
  }

  const [preferred = '', ...others] = dns
  return [
    ...title,
    ...details,
    field(
      isSelfAssigned(network) ? 'Autoconfiguration IPv4 Address' : 'IPv4 Address',
      status === 'conflict' ? `${ip}(Duplicate)` : ip,
    ),
    field('Subnet Mask', mask),
    field('Default Gateway', gateway),
    ...(isDetailed
      ? [field('DNS Servers', preferred), ...others.map((server) => `${' '.repeat(38)}${server}`)]
      : []),
  ]
}

/** Asks the router for an address again. */
const renew = ({ state, device }: Shell): Outcome => {
  const { automatic, status } = describeNetwork(state, device)

  if (!automatic || status === 'disconnected') {
    return print(
      'The operation failed as no adapter is in the state permissible for this operation.',
    )
  }

  const next = settleAddresses(dropAddress(state, device))
  const network = describeNetwork(next, findDevice(next, device.id) as Device)

  return {
    state: next,
    output: isSelfAssigned(network)
      ? [
          'An error occurred while renewing interface Ethernet : unable to contact',
          'your DHCP server. Request has timed out.',
        ]
      : describeAdapter(network, false),
  }
}

const runIpconfig: ShellCommand = (shell, args) => {
  const [option, ...others] = args.map((arg) => arg.toLowerCase())

  if (others.length === 0 && option === '/renew') {
    return renew(shell)
  }

  return others.length === 0 && (option === undefined || option === '/all')
    ? print(...describeAdapter(describeNetwork(shell.state, shell.device), option === '/all'))
    : print('Usage: ipconfig [/all | /renew]')
}

const runNslookup: ShellCommand = ({ state, device }, args) => {
  const [name, server = device.network?.dns?.[0] ?? ''] = args

  if (name === undefined || args.length > 2) {
    return print('Usage: nslookup <name> [DNS server]')
  }

  const address = parseIp(server)

  const answer =
    address === null ? { type: 'noAnswer' as const } : askServer(state, device, address, name)

  const title = ['Server:  UnKnown', `Address:  ${server}`, '']

  switch (answer.type) {
    case 'found':
      return print(
        ...title,
        'Non-authoritative answer:',
        `Name:    ${name}`,
        `Address:  ${formatIp(answer.address)}`,
      )
    case 'notFound':
      return print(...title, `*** UnKnown can't find ${name}: Non-existent domain`)
    case 'noAnswer':
      return print(
        'DNS request timed out.',
        '    timeout was 2 seconds.',
        ...title,
        '*** Request to UnKnown timed-out',
      )
  }
}

const commands: ReadonlyMap<string, ShellCommand> = new Map<string, ShellCommand>([
  ['cls', () => ({ output: [], clear: true })],
  ['exit', () => ({ output: [], exit: true })],
  [
    'help',
    () =>
      print(
        'cls                      Clears the screen.',
        'exit                     Closes the command prompt.',
        'help                     Lists the available commands.',
        'ipconfig [/all]          Shows the network settings of this computer.',
        'ipconfig /renew          Asks the router for an address again.',
        'nslookup <name>          Asks the DNS server for the address of a name.',
        'ping <address or name>   Checks whether a computer can be reached.',
      ),
  ],
  ['ipconfig', runIpconfig],
  ['nslookup', runNslookup],
  ['ping', runPing],
])

export const runOnWindows = (shell: Shell, name: string, args: readonly string[]): Outcome => {
  const command = commands.get(name.toLowerCase())
  return command
    ? command(shell, args)
    : print(`'${name}' is not recognized as an internal or external command.`)
}
