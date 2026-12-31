import { macOf } from './mac.ts'
import { formatIp, isHostAddress, parseIp, sameSubnet } from './address.ts'
import { dropAddress, isSelfAssigned, settleAddresses } from './dhcp.ts'
import {
  findPath,
  HOME,
  hostnameOf,
  isDirectory,
  listDirectory,
  parentOf,
  readDnsServers,
  readFile,
  RESOLV_CONF,
  USER,
} from './files.ts'
import type { Device, PingOutcome } from './model.ts'
import { askServer, resolve } from './names.ts'
import { hasConflict, hasLink, ping } from './network.ts'
import { readAddress } from './network-settings.ts'
import { PACKETS, print, type Outcome, type Shell, type ShellCommand } from './shell.ts'
import { findDevice, withDevice } from './topology.ts'

/** The command line of the Linux computers. */

export const linuxPrompt = (device: Device, directory: string): string =>
  `${USER}@${hostnameOf(device)}:${directory.replace(HOME, '~')}$ `

const runCat: ShellCommand = ({ state, device, directory }, args) => {
  if (args.length === 0) {
    return print('Usage: cat <file>')
  }

  return print(
    ...args.flatMap((typed) => {
      const path = findPath(directory, typed)
      const text = readFile(state, device, path)

      if (text !== undefined) {
        return text.replace(/\n$/, '').split('\n')
      }

      return [
        `cat: ${typed}: ${isDirectory(path) ? 'Is a directory' : 'No such file or directory'}`,
      ]
    }),
  )
}

const runCd: ShellCommand = ({ state, device, directory }, [typed = '~']) => {
  const path = findPath(directory, typed)

  if (isDirectory(path)) {
    return { output: [], directory: path }
  }

  const isFile = readFile(state, device, path) !== undefined
  return print(`bash: cd: ${typed}: ${isFile ? 'Not a directory' : 'No such file or directory'}`)
}

const runLs: ShellCommand = ({ state, device, directory }, args) => {
  // The options would only change how the list looks.
  const [typed = '.'] = args.filter((arg) => !arg.startsWith('-'))
  const path = findPath(directory, typed)

  if (isDirectory(path)) {
    const names = listDirectory(state, device, path)
    return print(...(names.length > 0 ? [names.join('  ')] : []))
  }

  return print(
    readFile(state, device, path) === undefined
      ? `ls: cannot access '${typed}': No such file or directory`
      : typed,
  )
}

const runNano: ShellCommand = ({ directory, asRoot }, args) => {
  const [typed] = args

  if (typed === undefined || args.length > 1) {
    return print('Usage: nano <file>')
  }

  const path = findPath(directory, typed)

  if (isDirectory(path)) {
    return print(`nano: ${path} is a directory`)
  }

  return isDirectory(parentOf(path))
    ? { output: [], editor: { path, asRoot } }
    : print(`nano: directory ${parentOf(path)} does not exist`)
}

const NOT_PERMITTED = 'RTNETLINK answers: Operation not permitted'

/**
 * Simplification: a computer has one address, so a new one takes the place of the old one. It is also
 * still there after a restart, which would need a file on a real computer.
 */
const addAddress = ({ state, device, asRoot }: Shell, typed: string): Outcome => {
  const [address = '', length = ''] = typed.split('/')
  const ip = readAddress(address)
  const prefix = /^\d{1,2}$/.test(length) ? Number(length) : 0

  if (ip === null || prefix < 1 || prefix > 32 || !isHostAddress(ip, prefix)) {
    return print(`Error: any valid prefix is expected rather than "${typed}".`)
  }

  if (!asRoot) {
    return print(NOT_PERMITTED)
  }

  const dns = readDnsServers(readFile(state, device, RESOLV_CONF)!)
  const network = { ip: formatIp(ip), prefix, dns }
  return {
    output: [],
    state: withDevice(state, device, { ...device, automatic: false, network }),
  }
}

/** Simplification: it replaces the gateway that there was. */
const addGateway = ({ state, device, asRoot }: Shell, typed: string): Outcome => {
  const { network } = device
  const gateway = readAddress(typed)

  if (gateway === null) {
    return print(`Error: any valid address is expected rather than "${typed}".`)
  }

  if (!asRoot) {
    return print(NOT_PERMITTED)
  }

  if (!network || !sameSubnet(gateway, parseIp(network.ip) as number, network.prefix)) {
    return print('Error: Nexthop has invalid gateway.')
  }

  return {
    output: [],
    state: withDevice(state, device, {
      ...device,
      network: { ...network, gateway: formatIp(gateway) },
    }),
  }
}

/** Asks the router for an address, also instead of one that was set by hand. */
const runDhclient: ShellCommand = ({ state, device, asRoot }, args) => {
  if (args.length > 1 || (args[0] ?? 'eth0') !== 'eth0') {
    return print('Usage: dhclient [eth0]')
  }

  if (!asRoot) {
    return print(NOT_PERMITTED)
  }

  const automatic = { ...device, automatic: true }
  const next = settleAddresses(dropAddress(withDevice(state, device, automatic), automatic))
  const network = findDevice(next, device.id)?.network
  return {
    state: next,
    output: [
      'DHCPDISCOVER on eth0 to 255.255.255.255 port 67',
      network && !isSelfAssigned(network) ? `bound to ${network.ip}` : 'No DHCPOFFERS received.',
    ],
  }
}

const runIp: ShellCommand = (shell, [object = '', action = 'show', ...others]) => {
  const { state, device } = shell
  const { network } = device
  const isUp = hasLink(state, device)

  if (action === 'show' && others.length === 0) {
    if (/^a(ddr(ess)?)?$/.test(object)) {
      return print(
        '1: lo: <LOOPBACK,UP,LOWER_UP> state UNKNOWN',
        '    inet 127.0.0.1/8 scope host lo',
        `2: eth0: ${isUp ? '<BROADCAST,MULTICAST,UP,LOWER_UP> state UP' : '<NO-CARRIER,BROADCAST,MULTICAST,UP> state DOWN'}`,
        `    link/ether ${macOf(device).toLowerCase()} brd ff:ff:ff:ff:ff:ff`,
        ...(network ? [`    inet ${network.ip}/${network.prefix} scope global eth0`] : []),
      )
    }

    if (/^r(oute)?$/.test(object)) {
      const down = isUp ? '' : ' linkdown'
      return print(
        ...(network?.gateway ? [`default via ${network.gateway} dev eth0${down}`] : []),
        ...(network
          ? [
              `${networkOf(network.ip, network.prefix)} dev eth0 scope link src ${network.ip}${down}`,
            ]
          : []),
      )
    }
  }

  const line = [action, ...others].join(' ')
  const [, address] = /^add (\S+) dev eth0$/.exec(line) ?? []
  const [, gateway] = /^add default via (\S+)(?: dev eth0)?$/.exec(line) ?? []

  if (/^a(ddr(ess)?)?$/.test(object) && address !== undefined) {
    return addAddress(shell, address)
  }

  if (/^r(oute)?$/.test(object) && gateway !== undefined) {
    return addGateway(shell, gateway)
  }

  return print(
    'Usage: ip address',
    '       ip address add <address>/<prefix> dev eth0',
    '       ip route',
    '       ip route add default via <gateway>',
  )
}

const networkOf = (ip: string, prefix: number): string => {
  const blockSize = 2 ** (32 - prefix)
  return `${formatIp(Math.floor((parseIp(ip) as number) / blockSize) * blockSize)}/${prefix}`
}

const pingLines = (
  outcome: PingOutcome,
  source: string | undefined,
  target: string,
  count: number,
): readonly string[] => {
  const numbers = Array.from({ length: count }, (_item, index) => index + 1)

  switch (outcome) {
    case 'reply':
      return numbers.map((seq) => `64 bytes from ${target}: icmp_seq=${seq} ttl=64 time=0.4 ms`)
    case 'hostUnreachable':
      return numbers.map((seq) => `From ${source} icmp_seq=${seq} Destination Host Unreachable`)
    case 'timedOut':
    case 'transmitFailed':
      return []
  }
}

const runPing: ShellCommand = ({ state, device }, args) => {
  const [count, host] = args[0] === '-c' ? [Number(args[1]), args[2]] : [PACKETS, args[0]]
  const expected = args[0] === '-c' ? 3 : 1

  if (host === undefined || args.length > expected || !(count >= 1 && count <= 100)) {
    return print('Usage: ping [-c <count>] <address or name>')
  }

  const target = resolve(state, device, host)

  if (target.type !== 'found') {
    return print(
      `ping: ${host}: ${target.type === 'notFound' ? 'Name or service not known' : 'Temporary failure in name resolution'}`,
    )
  }

  const outcome = ping(state, device, target.address)

  // Linux does not notice that another device has the same address. It only gets no answers.
  if (outcome === 'transmitFailed' && !hasConflict(state, device)) {
    return print('ping: connect: Network is unreachable')
  }

  const ip = formatIp(target.address)
  const received = outcome === 'reply' ? count : 0
  return print(
    `PING ${host} (${ip}) 56(84) bytes of data.`,
    ...pingLines(outcome, device.network?.ip, ip, count),
    '',
    `--- ${host} ping statistics ---`,
    `${count} packets transmitted, ${received} received, ${received > 0 ? 0 : 100}% packet loss`,
  )
}

const runNslookup: ShellCommand = ({ state, device }, args) => {
  const [name, server = device.network?.dns?.[0] ?? ''] = args

  if (name === undefined || args.length > 2) {
    return print('Usage: nslookup <name> [DNS server]')
  }

  const address = parseIp(server)
  const answer = address === null ? null : askServer(state, device, address, name)

  if (answer === null || answer.type === 'noAnswer') {
    return print(';; connection timed out; no servers could be reached')
  }

  return print(
    `Server:         ${server}`,
    `Address:        ${server}#53`,
    '',
    ...(answer.type === 'found'
      ? ['Non-authoritative answer:', `Name:   ${name}`, `Address: ${formatIp(answer.address)}`]
      : [`** server can't find ${name}: NXDOMAIN`]),
  )
}

/** These belong to the shell itself, so there is no program for the administrator to run. */
export const needsShell = (name: string): boolean => ['cd', 'exit', 'help'].includes(name)

const runSudo: ShellCommand = (shell, [name, ...args]) => {
  if (name === undefined) {
    return print('Usage: sudo <command>')
  }

  return commands.has(name) && !needsShell(name)
    ? runOnLinux({ ...shell, asRoot: true }, name, args)
    : print(`sudo: ${name}: command not found`)
}

const commands: ReadonlyMap<string, ShellCommand> = new Map<string, ShellCommand>([
  ['cat', runCat],
  ['cd', runCd],
  ['clear', () => ({ output: [], clear: true })],
  ['dhclient', runDhclient],
  ['exit', () => ({ output: [], exit: true })],
  [
    'help',
    () =>
      print(
        'cat <file>                Shows what is in a file.',
        'cd <directory>            Goes to another directory.',
        'clear                     Clears the screen.',
        'dhclient                  Asks the router for an address again.',
        'exit                      Closes the terminal.',
        'help                      Lists the available commands.',
        'hostname                  Shows the name of this computer.',
        'ip address [add ...]      Shows the IP address of this computer, or sets it.',
        'ip route [add ...]        Shows the gateway of this computer, or sets it.',
        'ls [directory]            Lists the files.',
        'nano <file>               Opens a file for editing.',
        'nslookup <name> [server]  Asks a DNS server for the address of a name.',
        'ping <address or name>    Checks whether a computer can be reached.',
        'pwd                       Shows the current directory.',
        'sudo <command>            Runs a command as the administrator (root).',
        'whoami                    Shows who runs the commands.',
      ),
  ],
  ['hostname', ({ device }) => print(hostnameOf(device))],
  ['ip', runIp],
  ['ls', runLs],
  ['nano', runNano],
  ['nslookup', runNslookup],
  ['ping', runPing],
  ['pwd', ({ directory }) => print(directory)],
  ['sudo', runSudo],
  ['whoami', ({ asRoot }) => print(asRoot ? 'root' : USER)],
])

export const commandNames: readonly string[] = [...commands.keys()]

export const runOnLinux = (shell: Shell, name: string, args: readonly string[]): Outcome => {
  if ([name, ...args].some((word) => /[|<>;&]/.test(word))) {
    return print('This simulation runs one command at a time, without | < > ; and &.')
  }

  return commands.get(name)?.(shell, args) ?? print(`bash: ${name}: command not found`)
}
