import { formatIp, parseIp } from './address.ts'
import type { Device, GameState, RunningPing, WaitingPing } from './model.ts'
import { resolve } from './names.ts'
import { hasConflict, reach } from './network.ts'
import { print, type Outcome, type ShellCommand } from './shell.ts'

/**
 * The ping command of both systems. The engine knows no time, so it sends one packet after the other only
 * as the game tells it that enough time has passed.
 */

const WINDOWS_PACKETS = 4

/** What a command that is still running has printed, and how it goes on, if at all. */
export interface PingStep {
  readonly output: readonly string[]
  readonly ping?: RunningPing
}

const isLinux = (device: Device): boolean => device.system === 'linux'

/**
 * How many milliseconds an answer from the internet takes. It is different for every packet, but the same
 * in every replay. The devices of the office answer almost at once.
 */
const farTime = ({ address, sent }: RunningPing): number => 11 + ((address + sent * 37) % 30) / 10

const windowsLine = (state: GameState, device: Device, ping: RunningPing): string => {
  const { address } = ping
  const { outcome, host } = reach(state, device, address)

  switch (outcome) {
    case 'reply': {
      const time = host ? '<1ms' : `=${Math.round(farTime(ping))}ms`
      return `Reply from ${formatIp(address)}: bytes=32 time${time} TTL=64`
    }

    case 'timedOut':
      return 'Request timed out.'
    case 'hostUnreachable':
      return `Reply from ${device.network!.ip}: Destination host unreachable.`
    case 'transmitFailed':
      return 'PING: transmit failed. General failure.'
  }
}

/** Linux prints nothing about a packet that gets no answer. */
const linuxLines = (state: GameState, device: Device, ping: RunningPing): readonly string[] => {
  const { address, sent } = ping
  const { outcome, host } = reach(state, device, address)

  switch (outcome) {
    case 'reply': {
      const time = host ? '0.4' : farTime(ping).toFixed(1)
      return [`64 bytes from ${formatIp(address)}: icmp_seq=${sent} ttl=64 time=${time} ms`]
    }

    case 'timedOut':
      return []
    case 'hostUnreachable':
      return [`From ${device.network!.ip} icmp_seq=${sent} Destination Host Unreachable`]
    case 'transmitFailed':
      // It does not notice that another device has the same address. It only gets no answers.
      return hasConflict(state, device) ? [] : ['ping: sendmsg: Network is unreachable']
  }
}

const summarize = (device: Device, { host, address, sent, received }: RunningPing) => {
  const lost = sent - received
  const percent = (100 * lost) / sent

  return isLinux(device)
    ? [
        '',
        `--- ${host} ping statistics ---`,
        `${sent} packets transmitted, ${received} received, ${Number(percent.toPrecision(6))}% packet loss`,
      ]
    : [
        '',
        `Ping statistics for ${formatIp(address)}:`,
        `    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${Math.floor(percent)}% loss)`,
      ]
}

/** What the ping is waiting for before it prints something again. */
const phaseOf = (
  state: GameState,
  device: Device,
  { address, count, sent }: RunningPing,
): WaitingPing['phase'] => {
  const { outcome } = reach(state, device, address)

  // Linux does not wait for an answer before it sends the next packet, only after the last one.
  const isPatient = !isLinux(device) || sent + 1 === count

  switch (outcome) {
    case 'reply':
      return 'nextPacket'
    case 'timedOut':
      return isPatient ? 'noAnswer' : 'nextPacket'
    case 'hostUnreachable':
      return isLinux(device) && sent > 0 ? 'nextPacket' : 'noNeighbour'
    case 'transmitFailed':
      return 'nextPacket'
  }
}

/** Sends the next packet. */
export const stepPing = (state: GameState, device: Device, before: RunningPing): PingStep => {
  const isAnswered = reach(state, device, before.address).outcome === 'reply'

  const ping = {
    ...before,
    sent: before.sent + 1,
    received: before.received + (isAnswered ? 1 : 0),
  }

  const lines = isLinux(device)
    ? linuxLines(state, device, ping)
    : [windowsLine(state, device, ping)]

  return ping.sent === ping.count
    ? { output: [...lines, ...summarize(device, ping)] }
    : { output: lines, ping }
}

/** The player stops it with Ctrl+C. */
export const stopPing = (device: Device, ping: RunningPing): readonly string[] => {
  // The first packet is on its way from the beginning.
  const summary = summarize(device, { ...ping, sent: Math.max(ping.sent, 1) })
  return isLinux(device) ? ['^C', ...summary.slice(1)] : [...summary, 'Control-C', '^C']
}

/** In any room, as the time passes for all of them. */
export const findWaitingPings = (state: GameState): readonly WaitingPing[] =>
  state.devices.flatMap((device) => {
    const ping = state.terminals[device.id]?.ping

    return ping
      ? [{ deviceId: device.id, phase: phaseOf(state, device, ping), sent: ping.sent }]
      : []
  })

/** The first packet needs no waiting, unless it takes time to find out what has become of it. */
const start = (
  state: GameState,
  device: Device,
  title: readonly string[],
  target: Pick<RunningPing, 'host' | 'address' | 'count'>,
): Outcome => {
  const ping = { ...target, sent: 0, received: 0 }

  const { output, ...rest } =
    phaseOf(state, device, ping) === 'nextPacket'
      ? stepPing(state, device, ping)
      : { output: [], ping }

  return { output: [...title, ...output], ...rest }
}

export const pingOnWindows: ShellCommand = ({ state, device }, args) => {
  const hosts = args.filter((arg) => !/^[-/]t$/i.test(arg))
  const [host] = hosts

  if (host === undefined || hosts.length > 1) {
    return print('', 'Usage: ping [-t] <address or name>')
  }

  const target = resolve(state, device, host)

  if (target.type !== 'found') {
    return print(`Ping request could not find host ${host}. Please check the name and try again.`)
  }

  const { address } = target
  const ip = formatIp(address)
  const isEndless = hosts.length < args.length

  return start(
    state,
    device,
    ['', `Pinging ${parseIp(host) === null ? `${host} [${ip}]` : ip} with 32 bytes of data:`],
    { host, address, ...(isEndless ? {} : { count: WINDOWS_PACKETS }) },
  )
}

export const pingOnLinux: ShellCommand = ({ state, device }, args) => {
  const isCounted = args[0] === '-c'
  const [host, ...others] = isCounted ? args.slice(2) : args
  const count = isCounted ? Number(args[1]) : undefined

  if (
    host === undefined ||
    others.length > 0 ||
    (count !== undefined && !(Number.isInteger(count) && count >= 1 && count <= 100))
  ) {
    return print('Usage: ping [-c <count>] <address or name>')
  }

  const target = resolve(state, device, host)

  if (target.type !== 'found') {
    return print(
      `ping: ${host}: ${target.type === 'notFound' ? 'Name or service not known' : 'Temporary failure in name resolution'}`,
    )
  }

  const { address } = target

  if (reach(state, device, address).outcome === 'transmitFailed' && !hasConflict(state, device)) {
    return print('ping: connect: Network is unreachable')
  }

  return start(state, device, [`PING ${host} (${formatIp(address)}) 56(84) bytes of data.`], {
    host,
    address,
    ...(count === undefined ? {} : { count }),
  })
}
