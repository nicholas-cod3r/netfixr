import { describe, expect, it } from 'vitest'
import { createInitialState, type Device, type GameState, type Scenario } from './model.ts'
import { advancePing, execute, promptOf } from './terminal.ts'
import { findWaitingPings } from './ping.ts'
import { at, office, patch, withCables, withDevice } from './test-support/scenario.ts'
import { findDevice } from './topology.ts'

type Change = Partial<Device>

const linux: Change = { system: 'linux', label: 'PC-A' }
const [address, gateway] = ['192.168.1.10', '192.168.1.1']
const network = { ip: address, prefix: 24, gateway, dns: [gateway] }
const unplugged = withCables(office, patch('c-pc', 'office', at('pc-a', 'lan'), null))

const start = (change: Change, scenario: Scenario = office): GameState =>
  createInitialState(withDevice(scenario, 'pc-a', change))

const pcOf = (state: GameState) => findDevice(state, 'pc-a') as Device

/** Runs the commands one after the other, and returns the terminal as it is after the last one. */
const type = (state: GameState, ...inputs: string[]) =>
  inputs.reduce<GameState>((current, input) => execute(current, pcOf(current), input), state)

/** Lets a ping send all of its packets. */
const finish = (state: GameState): GameState => {
  const [waiting] = findWaitingPings(state)
  return waiting ? finish(advancePing(state, waiting)!) : state
}

const outputOf = (state: GameState, ...inputs: string[]): readonly string[] =>
  finish(type(state, ...inputs)).terminals['pc-a']!.entries.at(-1)!.output

describe('the command prompt of Windows', () => {
  const windows = start({})

  const run = (input: string, change: Change = {}, scenario?: Scenario) =>
    outputOf(start(change, scenario), input)

  it('keeps what was typed and printed', () => {
    const { entries } = type(windows, 'foo', 'cls').terminals['pc-a']!

    expect(entries).toEqual([
      {
        prompt: 'C:\\>',
        input: 'foo',
        output: ["'foo' is not recognized as an internal or external command."],
      },
      { prompt: 'C:\\>', input: 'cls', output: [], clear: true },
    ])
  })

  it('lists its commands, whether typed in capitals or not', () => {
    expect(run('help').join('\n')).toMatch(/cls[^]*help[^]*ipconfig[^]*nslookup[^]*ping/)
    expect(run('  HELP ')).toEqual(run('help'))
  })

  describe('ping', () => {
    it.each([
      ['192.168.1.20', {}, 'Reply from 192.168.1.20: bytes=32 time<1ms TTL=64', 4],
      ['10.0.0.5', {}, 'Request timed out.', 0],
      ['192.168.1.99', {}, 'Reply from 192.168.1.10: Destination host unreachable.', 0],
      ['192.168.1.20', { network: undefined }, 'PING: transmit failed. General failure.', 0],
    ])('prints four lines for %s with %j', (target, change, line, received) =>
      expect(run(`ping ${target}`, change)).toEqual([
        '',
        `Pinging ${target} with 32 bytes of data:`,
        ...Array<string>(4).fill(line),
        '',
        `Ping statistics for ${target}:`,
        `    Packets: Sent = 4, Received = ${received}, Lost = ${4 - received} (${received ? 0 : 100}% loss)`,
      ]),
    )

    it('shows the address that belongs to a name', () => {
      const [, first, second] = run('ping www.example.com')
      expect(first).toMatch(/^Pinging www\.example\.com \[203\.0\.113\.\d+\] with/)
      expect(second).toMatch(/^Reply from 203\.0\.113\.\d+: bytes/)
    })

    it('says the same about an unknown name as without a DNS server', () => {
      expect(run('ping printer')).toEqual([
        'Ping request could not find host printer. Please check the name and try again.',
      ])

      expect(run('ping www.example.com', { network: { ...network, dns: [] } })[0]).toContain(
        'could not find host www.example.com',
      )
    })

    it.each(['ping', 'ping -t', 'ping 1.1.1.1 2.2.2.2'])('explains its usage for "%s"', (input) =>
      expect(run(input)).toEqual(['', 'Usage: ping [-t] <address or name>']),
    )
  })

  describe('ipconfig', () => {
    const title = ['', 'Windows IP Configuration', '']

    const lines = [
      ...title,
      '',
      'Ethernet adapter Ethernet:',
      '',
      '   IPv4 Address . . . . . . . . . . : 192.168.1.10',
      '   Subnet Mask . . . . . . . . . . .: 255.255.255.0',
      '   Default Gateway . . . . . . . . .: 192.168.1.1',
    ]

    const server = '   DNS Servers . . . . . . . . . . .: '

    it('prints the settings below each other', () => expect(run('ipconfig')).toEqual(lines))

    it('prints the DNS servers too, if everything is wanted', () => {
      const dns = ['192.168.1.1', '9.9.9.9']

      expect(run('ipconfig /ALL', { network: { ...network, dns } })).toEqual([
        ...lines.slice(0, 6),
        '   Physical Address . . . . . . . . : 02-00-00-00-00-10',
        '   DHCP Enabled . . . . . . . . . . : No',
        ...lines.slice(6),
        `${server}192.168.1.1`,
        `${' '.repeat(server.length)}9.9.9.9`,
      ])

      expect(run('ipconfig /all', { network: { ...network, dns: [] } }).at(-1)).toBe(server)
    })

    it('marks an address that another device has as well', () =>
      expect(run('ipconfig', { network: { ip: '192.168.1.20', prefix: 24 } })[6]).toContain(
        '192.168.1.20(Duplicate)',
      ))

    it('prints no address without a cable', () =>
      expect(run('ipconfig', {}, unplugged).slice(6)).toEqual([
        '   Media State . . . . . . . . . . .: Media disconnected',
      ]))

    it('prints the physical address without a cable too', () =>
      expect(run('ipconfig /all', {}, unplugged).slice(6)).toEqual([
        '   Media State . . . . . . . . . . .: Media disconnected',
        '   Physical Address . . . . . . . . : 02-00-00-00-00-10',
        '   DHCP Enabled . . . . . . . . . . : No',
      ]))

    it.each(['ipconfig /release', 'ipconfig /all x', 'ipconfig /renew x'])(
      'explains its usage for "%s"',
      (input) => expect(run(input)).toEqual(['', 'Usage: ipconfig [/all | /renew]']),
    )

    describe('with an automatic address', () => {
      const automatic: Change = { automatic: true, network: undefined }

      const giving = (enabled: boolean, first = '192.168.1.100', scenario = office) =>
        withDevice(scenario, 'router', {
          router: {
            internetIp: '198.51.100.24',
            dhcp: { enabled, first, last: '192.168.1.199' },
            reservations: [],
            leases: [],
          },
        })

      it('tells where it comes from', () => {
        expect(run('ipconfig /all', automatic, giving(true))[7]).toMatch(/DHCP Enabled .*: Yes$/)
        const madeUp = run('ipconfig', automatic, giving(false))[6]
        expect(madeUp).toMatch(/Autoconfiguration IPv4 Address .*: 169\.254\./)
      })

      it('gets another one when the router gives others by now', () => {
        const before = start(automatic, giving(true))
        const router = giving(true, '192.168.1.150').devices.find(({ id }) => id === 'router')!

        const changed = {
          ...before,
          devices: before.devices.map((device) => (device.id === 'router' ? router : device)),
        }

        expect(outputOf(changed, 'ipconfig')[6]).toContain('192.168.1.100')
        expect(outputOf(changed, 'ipconfig /RENEW')[6]).toContain('192.168.1.150')
        expect(outputOf(changed, 'ipconfig /renew', 'ipconfig')[6]).toContain('192.168.1.150')
      })

      it('gets none when nobody gives any', () =>
        expect(run('ipconfig /renew', automatic, giving(false)).join(' ')).toContain(
          'unable to contact your DHCP server',
        ))

      it.each([
        ['without a cable', automatic, unplugged],
        ['with settings made by hand', {}, office],
      ])('cannot ask for one %s', (_name, change, scenario) =>
        expect(run('ipconfig /renew', change, scenario)).toEqual([
          ...title,
          'The operation failed as no adapter is in the state permissible for this operation.',
        ]),
      )
    })
  })

  describe('nslookup', () => {
    it('shows the answer of the DNS server', () =>
      expect(run('nslookup www.example.com')).toEqual([
        'Server:  UnKnown',
        'Address:  192.168.1.1',
        '',
        'Non-authoritative answer:',
        'Name:    www.example.com',
        expect.stringMatching(/^Address: {2}203\.0\.113\.\d+$/),
      ]))

    it('tells an unknown name from a server that does not answer', () => {
      expect(run('nslookup printer').at(-1)).toBe(
        "*** UnKnown can't find printer: Non-existent domain",
      )

      for (const input of ['nslookup a.com 192.168.1.20', 'nslookup a.com printer']) {
        expect(run(input).at(-1)).toBe('*** Request to UnKnown timed-out')
      }

      expect(run('nslookup a.com', { network: { ...network, dns: undefined } })[0]).toBe(
        'DNS request timed out.',
      )
    })

    it('can ask another server', () =>
      expect(run('nslookup a.com 8.8.8.8')[1]).toBe('Address:  8.8.8.8'))

    it.each(['nslookup', 'nslookup a b c'])('explains its usage for "%s"', (input) =>
      expect(run(input)).toEqual(['Usage: nslookup <name> [DNS server]']),
    )
  })
})

describe('the command line of Linux', () => {
  const state = start(linux)
  const run = (...inputs: string[]) => outputOf(state, ...inputs)

  it('keeps the commands with the directory in which they were typed', () => {
    const after = type(state, 'cd /etc', 'pwd', 'clear', 'cd')

    expect(after.terminals['pc-a']!.entries).toEqual([
      { prompt: 'user@pc-a:~$ ', input: 'cd /etc', output: [] },
      { prompt: 'user@pc-a:/etc$ ', input: 'pwd', output: ['/etc'] },
      { prompt: 'user@pc-a:/etc$ ', input: 'clear', output: [], clear: true },
      { prompt: 'user@pc-a:/etc$ ', input: 'cd', output: [] },
    ])

    expect(promptOf(after, pcOf(after))).toBe('user@pc-a:~$ ')
  })

  it('lists its commands', () => {
    const commands = run('help').map((line) => line.split(' ')[0])
    expect(commands).toEqual([...commands].sort())
    expect(commands).toContain('nano')
  })

  it.each([
    ['ipconfig', 'bash: ipconfig: command not found'],
    ['PWD', 'bash: PWD: command not found'],
    ['whoami', 'user'],
    ['sudo whoami', 'root'],
    ['sudo sudo whoami', 'root'],
    ['sudo', 'Usage: sudo <command>'],
    ['sudo cd', 'sudo: cd: command not found'],
    ['sudo foo', 'sudo: foo: command not found'],
    ['hostname', 'pc-a'],
    ['cat', 'Usage: cat <file>'],
    ['cat /etc', 'cat: /etc: Is a directory'],
    ['cat nothing', 'cat: nothing: No such file or directory'],
    ['cat /etc/hostname', 'pc-a'],
    ['cd nothing', 'bash: cd: nothing: No such file or directory'],
    ['cd /etc/hostname', 'bash: cd: /etc/hostname: Not a directory'],
    ['ls /', 'etc  home'],
    ['ls -la /etc', 'hostname  resolv.conf'],
    ['ls /etc/hostname', '/etc/hostname'],
    ['ls nothing', "ls: cannot access 'nothing': No such file or directory"],
    ['nano', 'Usage: nano <file>'],
    ['nano a b', 'Usage: nano <file>'],
    ['nano /etc', 'nano: /etc is a directory'],
    ['nano /nothing/a', 'nano: directory /nothing does not exist'],
    [
      'echo a | sudo tee /etc/hostname',
      'This simulation runs one command at a time, without | < > ; and &.',
    ],
  ])('answers "%s" with "%s"', (input, line) => expect(run(input)).toEqual([line]))

  it('prints nothing about an empty directory', () => expect(run('ls')).toEqual([]))

  it('prints files one after the other', () =>
    expect(run('cd /etc', 'cat hostname resolv.conf')).toEqual([
      'pc-a',
      '# The DNS servers that this computer asks for the addresses of names',
      'nameserver 192.168.1.1',
    ]))

  it('opens a file in the editor, which another command closes', () => {
    const editorAfter = (...inputs: string[]) => type(state, ...inputs).terminals['pc-a']!.editor
    expect(editorAfter('nano notes')).toEqual({ path: '/home/user/notes', asRoot: false })

    expect(editorAfter('cd /etc', 'sudo nano resolv.conf')).toEqual({
      path: '/etc/resolv.conf',
      asRoot: true,
    })

    expect(editorAfter('nano notes', 'ls')).toBeUndefined()
  })

  describe('ip', () => {
    const wires = { up: '<BROADCAST,MULTICAST,UP,LOWER_UP> state UP' }

    it.each(['ip a', 'ip addr', 'ip address show'])('shows the address for "%s"', (input) =>
      expect(run(input)).toEqual([
        '1: lo: <LOOPBACK,UP,LOWER_UP> state UNKNOWN',
        '    inet 127.0.0.1/8 scope host lo',
        `2: eth0: ${wires.up}`,
        '    link/ether 02:00:00:00:00:10 brd ff:ff:ff:ff:ff:ff',
        '    inet 192.168.1.10/24 scope global eth0',
      ]),
    )

    it.each(['ip r', 'ip route'])('shows the gateway for "%s"', (input) =>
      expect(run(input)).toEqual([
        'default via 192.168.1.1 dev eth0',
        '192.168.1.0/24 dev eth0 scope link src 192.168.1.10',
      ]),
    )

    it('shows that the cable is not connected', () => {
      const off = start(linux, unplugged)
      expect(outputOf(off, 'ip a')[2]).toContain('NO-CARRIER')
      expect(outputOf(off, 'ip r')).toEqual(run('ip r').map((line) => `${line} linkdown`))
    })

    it('shows only what there is', () => {
      const without = start({ ...linux, network: undefined })
      expect(outputOf(without, 'ip a')).toHaveLength(4)
      expect(outputOf(without, 'ip r')).toEqual([])
      const isolated = start({ ...linux, network: { ip: address, prefix: 24 } })
      expect(outputOf(isolated, 'ip r')).toHaveLength(1)
    })

    it.each(['ip', 'ip link', 'ip a add', 'ip a show eth0'])(
      'explains its usage for "%s"',
      (input) =>
        expect(run(input)).toEqual([
          'Usage: ip address',
          '       ip address add <address>/<prefix> dev eth0',
          '       ip route',
          '       ip route add default via <gateway>',
        ]),
    )

    const networkAfter = (...inputs: string[]) => pcOf(type(state, ...inputs)).network
    const add = 'sudo ip address add 192.168.1.50/24 dev eth0'

    it('sets an address by hand, which has no gateway until that is set too', () => {
      const own = { ip: '192.168.1.50', prefix: 24, dns: [gateway] }
      expect(networkAfter(add)).toEqual(own)

      for (const input of [
        'ip route add default via 192.168.1.1',
        'ip r add default via 192.168.1.1 dev eth0',
      ]) {
        expect(networkAfter(add, `sudo ${input}`)).toEqual({ ...own, gateway })
      }
    })

    it('no longer asks for an address after that', () => {
      const client = start({ ...linux, automatic: true })
      expect(pcOf(type(client, add))).toMatchObject({ automatic: false, network: { prefix: 24 } })
    })

    it.each([
      ['ip address add 192.168.1.50/24 dev eth0', 'RTNETLINK answers: Operation not permitted'],
      ['ip route add default via 192.168.1.1', 'RTNETLINK answers: Operation not permitted'],
      ['sudo ip route add default via 10.0.0.1', 'Error: Nexthop has invalid gateway.'],
      [
        'sudo ip route add default via router',
        'Error: any valid address is expected rather than "router".',
      ],
      ...['192.168.1.50', '192.168.1.50/0', '192.168.1.50/33', '192.168.1.0/24', 'x/24'].map(
        (typed) => [
          `sudo ip address add ${typed} dev eth0`,
          `Error: any valid prefix is expected rather than "${typed}".`,
        ],
      ),
    ])('refuses "%s"', (input, line) => {
      expect(run(input)).toEqual([line])
      expect(networkAfter(input)).toEqual(network)
    })

    it('needs an address before a gateway', () => {
      const none = start({ ...linux, network: undefined })

      expect(outputOf(none, 'sudo ip route add default via 192.168.1.1')).toEqual([
        'Error: Nexthop has invalid gateway.',
      ])
    })
  })

  describe('dhclient', () => {
    const router = office.devices.find(({ id }) => id === 'router')!.router!
    const dhcp = { ...router.dhcp, enabled: true }
    const served = withDevice(office, 'router', { router: { ...router, dhcp } })
    const discover = 'DHCPDISCOVER on eth0 to 255.255.255.255 port 67'

    it('gets an address from the router in place of the one set by hand', () => {
      const after = type(start(linux, served), 'sudo dhclient eth0')

      expect(after.terminals['pc-a']!.entries[0]!.output).toEqual([
        discover,
        'bound to 192.168.1.100',
      ])

      expect(pcOf(after)).toMatchObject({
        automatic: true,
        network: { ip: '192.168.1.100', gateway },
      })
    })

    it('replaces the DNS servers in their file, but no other file', () => {
      const files = { '/etc/resolv.conf': 'nameserver 9.9.9.9', '/home/user/notes': 'a' }
      const after = type({ ...start(linux, served), files: { 'pc-a': files } }, 'sudo dhclient')
      expect(after.files).toEqual({ 'pc-a': { '/home/user/notes': 'a' } })
      expect(outputOf(after, 'cat /etc/resolv.conf')).toContain('nameserver 192.168.1.1')
    })

    it.each([
      ['no router gives any', office],
      ['the cable is not connected', unplugged],
    ])('gets nothing when %s', (_name, scenario) =>
      expect(outputOf(start(linux, scenario), 'sudo dhclient')).toEqual([
        discover,
        'No DHCPOFFERS received.',
      ]),
    )

    it.each([
      ['dhclient', 'RTNETLINK answers: Operation not permitted'],
      ['sudo dhclient eth1', 'Usage: dhclient [eth0]'],
      ['sudo dhclient eth0 eth0', 'Usage: dhclient [eth0]'],
    ])('answers "%s" with "%s"', (input, line) => expect(run(input)).toEqual([line]))
  })

  describe('ping', () => {
    it('counts the answers', () =>
      expect(run('ping -c 2 192.168.1.1')).toEqual([
        'PING 192.168.1.1 (192.168.1.1) 56(84) bytes of data.',
        '64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=0.4 ms',
        '64 bytes from 192.168.1.1: icmp_seq=2 ttl=64 time=0.4 ms',
        '',
        '--- 192.168.1.1 ping statistics ---',
        '2 packets transmitted, 2 received, 0% packet loss',
      ]))

    it('shows that nobody has answered', () => {
      expect(run('ping -c 4 10.0.0.5').slice(1)).toEqual([
        '',
        '--- 10.0.0.5 ping statistics ---',
        '4 packets transmitted, 0 received, 100% packet loss',
      ])

      expect(run('ping -c 1 192.168.1.99')[1]).toBe(
        'From 192.168.1.10 icmp_seq=1 Destination Host Unreachable',
      )
    })

    it('does not know why nobody answers when another device has the same address', () => {
      const twin = start({ ...linux, network: { ...network, ip: '192.168.1.20' } })
      expect(outputOf(twin, 'ping -c 4 192.168.1.1').at(-1)).toContain('100% packet loss')
    })

    it('cannot send anything without a way out', () =>
      expect(outputOf(start(linux, unplugged), 'ping 8.8.8.8')).toEqual([
        'ping: connect: Network is unreachable',
      ]))

    it('tells an unknown name from a DNS server that does not answer', () => {
      expect(run('ping -c 1 www.example.com')[0]).toMatch(
        /^PING www\.example\.com \(203\.0\.113\.\d+\)/,
      )

      expect(run('ping printer')).toEqual(['ping: printer: Name or service not known'])
      const lost = start({ ...linux, network: { ...network, dns: ['192.168.1.99'] } })

      expect(outputOf(lost, 'ping www.example.com')).toEqual([
        'ping: www.example.com: Temporary failure in name resolution',
      ])
    })

    it.each(['ping', 'ping a b', 'ping -c 0 a', 'ping -c 101 a', 'ping -c x a', 'ping -c 2'])(
      'explains its usage for "%s"',
      (input) => expect(run(input)).toEqual(['Usage: ping [-c <count>] <address or name>']),
    )
  })

  describe('nslookup', () => {
    it('shows the answer of the DNS server', () =>
      expect(run('nslookup www.example.com')).toEqual([
        'Server:         192.168.1.1',
        'Address:        192.168.1.1#53',
        '',
        'Non-authoritative answer:',
        'Name:   www.example.com',
        expect.stringMatching(/^Address: 203\.0\.113\.\d+$/),
      ]))

    it('tells an unknown name from a server that does not answer', () => {
      expect(run('nslookup printer').at(-1)).toBe("** server can't find printer: NXDOMAIN")
      const silent = [';; connection timed out; no servers could be reached']
      expect(run('nslookup a.com 192.168.1.20')).toEqual(silent)
      const none = start({ ...linux, network: undefined })
      expect(outputOf(none, 'nslookup a.com')).toEqual(silent)
    })

    it.each(['nslookup', 'nslookup a b c'])('explains its usage for "%s"', (input) =>
      expect(run(input)).toEqual(['Usage: nslookup <name> [DNS server]']),
    )
  })
})

it.each([
  ['Windows', {}, 'C:\\>'],
  ['Linux', linux, 'user@pc-a:~$ '],
])('an empty line brings only another prompt on %s', (_name, change, prompt) => {
  const { entries } = type(start(change), '', '  ').terminals['pc-a']!

  expect(entries).toEqual([
    { prompt, input: '', output: [] },
    { prompt, input: '  ', output: [] },
  ])
})

it.each([
  ['Windows', {}, 'EXIT'],
  ['Linux', linux, 'exit'],
])('a terminal of %s begins anew after it has been left', (_name, change, input) => {
  const after = type(start(change), 'help', 'cd /etc', input)
  expect(after.terminals['pc-a']).toEqual({ entries: [], directory: '/home/user' })
})
