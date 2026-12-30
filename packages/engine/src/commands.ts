import type { Cable, CableEnd, Device, GameState, PortRef } from './model.ts'
import { connectorFor, connectorOf, hasRocker, isRunning, switchOffUnpowered } from './power.ts'
import { fail, ok, type Result } from './result.ts'
import { execute } from './terminal.ts'
import { isTester } from './tester.ts'
import { findCableAt, findDevice } from './topology.ts'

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
  | 'noTerminal'
  | 'emptyInput'
  | 'cableAttached'
  | 'stillPlugged'
  | 'wrongDiagnosis'

/**
 * Something that is in another room, inside a wall or does not exist at all gives the same `notHere`
 * error, so that error messages cannot be used to explore hidden state.
 */
const findDeviceHere = (state: GameState, deviceId: string): Device | undefined => {
  const device = findDevice(state, deviceId)
  return device?.roomId === state.currentRoomId ? device : undefined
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
 * Simplification: a tool can be fetched from another room without going there. Not while it is connected
 * to something though, because everything else stays in its room.
 */
const carryTool = (
  state: GameState,
  toolId: string,
  roomId: string | undefined,
): Result<GameState, CommandError> => {
  const cable = state.cables.find((item) => item.id === toolId && item.spare)

  if (cable) {
    return cable.ends.some((end) => end !== null)
      ? fail('stillPlugged')
      : ok(withCable(state, cable, { ...cable, roomId }))
  }

  const tool = findDevice(state, toolId)

  if (!tool || !isTester(tool)) {
    return fail('notHere')
  }

  if (tool.ports.some((port) => findCableAt(state, { deviceId: toolId, portId: port.id }))) {
    return fail('cableAttached')
  }

  return ok({
    ...state,
    devices: state.devices.map((item) => (item === tool ? { ...tool, roomId } : item)),
  })
}

export const apply = (state: GameState, command: Command): Result<GameState, CommandError> => {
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

      const pressed = { ...device, on: !device.on }

      if (pressed.on && !hasRocker(device) && !isRunning(state, pressed)) {
        return fail('nothingHappens')
      }

      return ok(
        switchOffUnpowered({
          ...state,
          devices: state.devices.map((item) => (item === device ? pressed : item)),
        }),
      )
    }

    case 'runTerminal': {
      const device = findDeviceHere(state, command.deviceId)

      if (!device) {
        return fail('notHere')
      }

      if (device.kind !== 'workstation') {
        return fail('noTerminal')
      }

      if (!isRunning(state, device)) {
        return fail('poweredOff')
      }

      if (command.input.trim() === '') {
        return fail('emptyInput')
      }

      const entry = { input: command.input, result: execute(state, device, command.input) }
      const history = state.terminals[device.id] ?? []
      return ok({ ...state, terminals: { ...state.terminals, [device.id]: [...history, entry] } })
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
  }
}
