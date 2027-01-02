import { formatIp } from './address.ts'
import { findOpenRouter, isRouter } from './browser.ts'
import { isComputer, withDefaultSystem, withOtherSystem } from './computer.ts'
import { dropAddress, settleAddresses } from './dhcp.ts'
import { canWrite, readDnsServers, RESOLV_CONF } from './files.ts'
import { askHint } from './hints.ts'
import type {
  Cable,
  CableEnd,
  Device,
  GameState,
  HintLevel,
  OperatingSystem,
  PortRef,
  WaitingOnt,
  WaitingPage,
  WaitingPing,
  WaitingPrinter,
} from './model.ts'
import {
  readAddress,
  readNetworkSettings,
  type NetworkInput,
  type SettingsError,
} from './network-settings.ts'
import { advanceOnt, settleOnts } from './ont.ts'
import {
  connectorFor,
  connectorOf,
  hasRocker,
  isRunning,
  switchOffUnpowered,
  withoutKeys,
} from './power.ts'
import {
  advancePrinting,
  discardPages,
  finishWarmUp,
  printTestPage,
  withPrinter,
} from './printing.ts'
import { fail, ok, type Result } from './result.ts'
import { readRouterSettings, type RouterInput } from './router-settings.ts'
import { advancePing, execute, interrupt, terminalOf, withTerminal } from './terminal.ts'
import { isTool } from './tool.ts'
import { findCableAt, findDevice, withDevice } from './topology.ts'

export type EndIndex = 0 | 1

/** What a cable tester can find. So far only broken wires occur in the simulation. */
export type LineFault = 'brokenWire' | 'shortCircuit' | 'swappedWires'

/** Everything the player can do. A game is fully described by its scenario and a list of these. */
export type Command =
  | { readonly type: 'move'; readonly roomId: string }
  | {
      readonly type: 'plugCable'
      readonly cableId: string
      readonly end: EndIndex
      readonly port: PortRef
    }
  | { readonly type: 'unplugCable'; readonly cableId: string; readonly end: EndIndex }
  | { readonly type: 'pressPower'; readonly deviceId: string }
  | { readonly type: 'runTerminal'; readonly deviceId: string; readonly input: string }
  /** Ctrl+C: stops what is running on the command line. */
  | { readonly type: 'interrupt'; readonly deviceId: string }
  /** Saves the file that is open in the editor of a computer. */
  | { readonly type: 'saveFile'; readonly deviceId: string; readonly text: string }
  | { readonly type: 'closeEditor'; readonly deviceId: string }
  /** What a computer can do by itself, and a printer when its button is pressed. */
  | { readonly type: 'shutDown' | 'restart'; readonly deviceId: string }
  /**
   * Chooses the system that a computer does not start by itself. The engine knows no time, so this comes
   * after the start, and the computer starts again with the other one.
   */
  | {
      readonly type: 'startSystem'
      readonly deviceId: string
      readonly system: OperatingSystem
    }
  /** Replaces the network settings of a Windows computer or a printer. */
  | ({ readonly type: 'configureNetwork'; readonly deviceId: string } & NetworkInput)
  /** Adds a printer to a Windows computer, or changes the address of the one that it has. */
  | { readonly type: 'configurePrinter'; readonly deviceId: string; readonly address: string }
  | { readonly type: 'removePrinter' | 'printTestPage'; readonly deviceId: string }
  /** Throws away all the pages that lie on a printer. */
  | { readonly type: 'discardPages'; readonly deviceId: string }
  /** Opens an address in the browser of a computer. */
  | { readonly type: 'browse'; readonly deviceId: string; readonly address: string }
  /** Saves the settings of the router whose page is open in the browser of a computer. */
  | ({ readonly type: 'configureRouter'; readonly deviceId: string } & RouterInput)
  /**
   * Not done by the player: the game sends it when enough time has passed for an ONT to finish what it
   * is doing, wherever the player is. The engine itself knows no time, so that games can be replayed.
   */
  | ({ readonly type: 'advanceOnt' } & WaitingOnt)
  /** The same for a ping that sends its packets one after the other. */
  | ({ readonly type: 'advancePing' } & WaitingPing)
  /** The same for a page that is on its way to a printer. */
  | ({ readonly type: 'advancePrinting' } & WaitingPage)
  /** The same for a printer that has been turned on. */
  | ({ readonly type: 'finishWarmUp' } & WaitingPrinter)
  /** Puts a tool into the current room, from the bag or from where it was left. */
  | { readonly type: 'placeTool'; readonly toolId: string }
  /** Puts a tool into the bag. */
  | { readonly type: 'packTool'; readonly toolId: string }
  /**
   * Has the cable replaced that runs inside the wall from a socket or patch panel. The technician comes
   * in vain unless the player knows what is wrong with it.
   */
  | {
      readonly type: 'callTechnician'
      readonly port: PortRef
      readonly fault: LineFault
    }
  /** Asks what to do next. Only the second level tells the exact values. */
  | { readonly type: 'askHint'; readonly level: HintLevel }

export type CommandError =
  | 'unknownRoom'
  | 'notHere'
  | 'endAlreadyPlugged'
  | 'endNotPlugged'
  | 'captiveEnd'
  | 'wrongConnector'
  | 'portOccupied'
  | 'noPowerButton'
  | 'nothingHappens'
  | 'poweredOff'
  | 'notAComputer'
  | 'emptyInput'
  | 'commandRunning'
  | 'wrongDiagnosis'
  | 'permissionDenied'
  | SettingsError

/**
 * Something that is in another room, inside a wall or does not exist at all gives the same `notHere`
 * error, so that error messages cannot be used to explore hidden state.
 */
const findDeviceHere = (state: GameState, deviceId: string): Device | undefined => {
  const device = findDevice(state, deviceId)
  return device?.roomId === state.currentRoomId ? device : undefined
}

const findRunning = (
  state: GameState,
  deviceId: string,
  isRight: (device: Device) => boolean,
): Result<Device, CommandError> => {
  const device = findDeviceHere(state, deviceId)

  if (!device) {
    return fail('notHere')
  }

  if (!isRight(device)) {
    return fail('notAComputer')
  }

  return isRunning(state, device) ? ok(device) : fail('poweredOff')
}

const findRunningComputer = (state: GameState, deviceId: string): Result<Device, CommandError> =>
  findRunning(state, deviceId, isComputer)

/** A router can show its own page without a computer, whatever the address is. */
const findRunningBrowser = (state: GameState, deviceId: string): Result<Device, CommandError> =>
  findRunning(state, deviceId, (device) => isComputer(device) || isRouter(device))

const hasNetworkSettings = (device: Device): boolean =>
  isComputer(device) || device.kind === 'printer'

/**
 * For what is set in a window. On Linux there is none: some settings are in files, and it cannot print.
 */
const findRunningWindows = (state: GameState, deviceId: string): Result<Device, CommandError> => {
  const computer = findRunningComputer(state, deviceId)
  return computer.ok && computer.value.system === 'linux' ? fail('notHere') : computer
}

/** Refuses only what cannot be an address. Whether there is a printer at it is for the player to see. */
const configurePrinter = (
  state: GameState,
  deviceId: string,
  address: string,
): Result<GameState, CommandError> => {
  const computer = findRunningWindows(state, deviceId)

  if (!computer.ok) {
    return computer
  }

  const ip = readAddress(address)

  return ip === null
    ? fail('invalidIp')
    : ok(withPrinter(state, computer.value, { address: formatIp(ip) }))
}

const configureRouter = (
  state: GameState,
  deviceId: string,
  input: RouterInput,
): Result<GameState, CommandError> => {
  const browser = findRunningBrowser(state, deviceId)

  if (!browser.ok) {
    return browser
  }

  const router = findOpenRouter(state, browser.value)

  if (!router) {
    return fail('notHere')
  }

  const settings = readRouterSettings(input, router.router)
  return settings.ok ? ok(withDevice(state, router, { ...router, ...settings.value })) : settings
}

/** Some files are also settings, which take effect at once. */
const saveFile = (
  state: GameState,
  deviceId: string,
  text: string,
): Result<GameState, CommandError> => {
  const computer = findRunningComputer(state, deviceId)

  if (!computer.ok) {
    return computer
  }

  const device = computer.value
  const { editor } = terminalOf(state, device)

  if (!editor) {
    return fail('notHere')
  }

  if (!canWrite(editor.path, editor.asRoot)) {
    return fail('permissionDenied')
  }

  const saved: GameState = {
    ...state,
    files: { ...state.files, [device.id]: { ...state.files[device.id], [editor.path]: text } },
  }

  return ok(
    editor.path === RESOLV_CONF && device.network
      ? withDevice(saved, device, {
          ...device,
          network: { ...device.network, dns: readDnsServers(text) },
        })
      : saved,
  )
}

const countStart = (state: GameState, { id }: Device): GameState => ({
  ...state,
  starts: { ...state.starts, [id]: (state.starts[id] ?? 0) + 1 },
})

/** The computer starts again as `changed`, with an empty screen. */
const startAgain = (state: GameState, device: Device, changed: Device): GameState => {
  const ids = new Set([device.id])

  const cleared: GameState = {
    ...state,
    terminals: withoutKeys(state.terminals, ids),
    browsers: withoutKeys(state.browsers, ids),
  }

  return countStart(dropAddress(withDevice(cleared, device, changed), changed), changed)
}

const findCableHere = (state: GameState, cableId: string): Cable | undefined =>
  state.cables.find(
    (cable) =>
      cable.id === cableId && cable.kind !== 'fixed' && cable.roomId === state.currentRoomId,
  )

const withCable = (state: GameState, cable: Cable, changed: Cable): GameState => ({
  ...state,
  cables: state.cables.map((item) => (item === cable ? changed : item)),
})

const withCableEnd = (
  state: GameState,
  cable: Cable,
  end: EndIndex,
  value: CableEnd,
): GameState => {
  const ends: Cable['ends'] = end === 0 ? [value, cable.ends[1]] : [cable.ends[0], value]
  return switchOffUnpowered(withCable(state, cable, { ...cable, ends }))
}

/** The cable that runs inside the wall from a socket or patch panel in the current room. */
const findWallCable = (state: GameState, { deviceId, portId }: PortRef): Cable | undefined => {
  const port = findDeviceHere(state, deviceId)?.ports.find((item) => item.id === portId)

  return port?.through === undefined || port.concealed
    ? undefined
    : findCableAt(state, { deviceId, portId: port.through })
}

/**
 * Every plug is pulled out on the way: those of a cable, and those that are in a tool.
 *
 * Simplification: a tool can be fetched from another room without going there.
 */
const carryTool = (
  state: GameState,
  toolId: string,
  roomId: string | undefined,
): Result<GameState, CommandError> => {
  const cable = state.cables.find((item) => item.id === toolId && item.spare)

  if (cable) {
    return ok(withCable(state, cable, { ...cable, ends: [null, null], roomId }))
  }

  const tool = findDevice(state, toolId)

  if (!tool || !isTool(tool)) {
    return fail('notHere')
  }

  const pullOut = (end: CableEnd): CableEnd => (end?.deviceId === toolId ? null : end)

  const freed: GameState = {
    ...state,
    cables: state.cables.map((item) => ({
      ...item,
      ends: [pullOut(item.ends[0]), pullOut(item.ends[1])],
    })),
  }

  return ok(withDevice(freed, tool, { ...tool, roomId }))
}

const change = (state: GameState, command: Command): Result<GameState, CommandError> => {
  switch (command.type) {
    case 'move': {
      if (!state.rooms.some((room) => room.id === command.roomId)) {
        return fail('unknownRoom')
      }

      return ok({ ...state, currentRoomId: command.roomId })
    }

    case 'plugCable': {
      const cable = findCableHere(state, command.cableId)

      const port = findDeviceHere(state, command.port.deviceId)?.ports.find(
        (item) => item.id === command.port.portId,
      )

      if (!cable || !port || port.concealed) {
        return fail('notHere')
      }

      if (cable.ends[command.end] !== null) {
        return fail('endAlreadyPlugged')
      }

      if (connectorOf(port) !== connectorFor(cable.kind, command.end)) {
        return fail('wrongConnector')
      }

      if (findCableAt(state, command.port)) {
        return fail('portOccupied')
      }

      const { deviceId, portId } = command.port
      return ok(withCableEnd(state, cable, command.end, { deviceId, portId }))
    }

    case 'unplugCable': {
      const cable = findCableHere(state, command.cableId)

      if (!cable) {
        return fail('notHere')
      }

      if (cable.ends[command.end] === null) {
        return fail('endNotPlugged')
      }

      if (connectorFor(cable.kind, command.end) === 'captive') {
        return fail('captiveEnd')
      }

      return ok(withCableEnd(state, cable, command.end, null))
    }

    case 'pressPower': {
      const device = findDeviceHere(state, command.deviceId)

      if (!device) {
        return fail('notHere')
      }

      if (device.on === undefined) {
        return fail('noPowerButton')
      }

      const pressed = { ...withDefaultSystem(device), on: !device.on }

      if (pressed.on && !hasRocker(device) && !isRunning(state, pressed)) {
        return fail('nothingHappens')
      }

      const next = switchOffUnpowered(withDevice(state, device, pressed))
      return ok(pressed.on ? countStart(next, device) : next)
    }

    case 'shutDown': {
      const running = findRunning(state, command.deviceId, hasNetworkSettings)

      return running.ok
        ? ok(switchOffUnpowered(withDevice(state, running.value, { ...running.value, on: false })))
        : running
    }

    case 'restart': {
      const computer = findRunningComputer(state, command.deviceId)

      return computer.ok
        ? ok(startAgain(state, computer.value, withDefaultSystem(computer.value)))
        : computer
    }

    case 'startSystem': {
      const computer = findRunningComputer(state, command.deviceId)

      if (!computer.ok) {
        return computer
      }

      return computer.value.otherSystem?.system === command.system
        ? ok(startAgain(state, computer.value, withOtherSystem(computer.value)))
        : fail('notHere')
    }

    case 'runTerminal': {
      const computer = findRunningComputer(state, command.deviceId)

      if (!computer.ok) {
        return computer
      }

      const device = computer.value

      if (terminalOf(state, device).ping) {
        return fail('commandRunning')
      }

      return ok(execute(state, device, command.input))
    }

    case 'interrupt': {
      const computer = findRunningComputer(state, command.deviceId)
      return computer.ok ? ok(interrupt(state, computer.value)) : computer
    }

    case 'saveFile':
      return saveFile(state, command.deviceId, command.text)

    case 'closeEditor': {
      const computer = findRunningComputer(state, command.deviceId)

      if (!computer.ok) {
        return computer
      }

      const { entries, directory } = terminalOf(state, computer.value)
      return ok(withTerminal(state, computer.value, { entries, directory }))
    }

    case 'configureNetwork': {
      const running = findRunning(state, command.deviceId, hasNetworkSettings)

      if (!running.ok) {
        return running
      }

      const device = running.value

      // It has no such window: there the settings are in files.
      if (device.system === 'linux') {
        return fail('notHere')
      }

      if (command.automatic) {
        return ok(withDevice(state, device, { ...device, automatic: true, network: undefined }))
      }

      const network = readNetworkSettings(command)
      return network.ok
        ? ok(withDevice(state, device, { ...device, automatic: false, network: network.value }))
        : network
    }

    case 'configurePrinter':
      return configurePrinter(state, command.deviceId, command.address)

    case 'removePrinter':

    case 'printTestPage': {
      const computer = findRunningWindows(state, command.deviceId)

      if (!computer.ok) {
        return computer
      }

      if (!computer.value.printer) {
        return fail('notHere')
      }

      return ok(
        command.type === 'removePrinter'
          ? withPrinter(state, computer.value, undefined)
          : printTestPage(state, computer.value),
      )
    }

    case 'discardPages': {
      const printer = findDeviceHere(state, command.deviceId)

      return printer && state.printedPages[printer.id]
        ? ok(discardPages(state, printer))
        : fail('notHere')
    }

    case 'browse': {
      const browser = findRunningBrowser(state, command.deviceId)

      if (!browser.ok) {
        return browser
      }

      return command.address.trim() === ''
        ? fail('emptyInput')
        : ok({ ...state, browsers: { ...state.browsers, [command.deviceId]: command.address } })
    }

    case 'configureRouter':
      return configureRouter(state, command.deviceId, command)

    case 'advanceOnt': {
      const advanced = advanceOnt(state, command)
      return advanced ? ok(advanced) : fail('nothingHappens')
    }

    case 'advancePing': {
      const advanced = advancePing(state, command)
      return advanced ? ok(advanced) : fail('nothingHappens')
    }

    case 'advancePrinting': {
      const advanced = advancePrinting(state, command)
      return advanced ? ok(advanced) : fail('nothingHappens')
    }

    case 'finishWarmUp': {
      const warm = finishWarmUp(state, command)
      return warm ? ok(warm) : fail('nothingHappens')
    }

    case 'placeTool':
      return carryTool(state, command.toolId, state.currentRoomId)

    case 'packTool':
      return carryTool(state, command.toolId, undefined)

    case 'callTechnician': {
      const cable = findWallCable(state, command.port)

      if (!cable) {
        return fail('notHere')
      }

      // The same answer for a sound line: the player has to find that out with the tester.
      if (!cable.brokenWires?.length || command.fault !== 'brokenWire') {
        return fail('wrongDiagnosis')
      }

      return ok(withCable(state, cable, { ...cable, brokenWires: [] }))
    }

    case 'askHint':
      return ok(askHint(state, command.level))
  }
}

export const apply = (state: GameState, command: Command): Result<GameState, CommandError> => {
  const result = change(state, command)
  return result.ok ? ok(settleAddresses(settleOnts(result.value))) : result
}
