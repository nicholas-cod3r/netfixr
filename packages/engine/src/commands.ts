import type { Cable, CableEnd, Device, GameState, PortRef } from './model.ts'
import { connectorFor, connectorOf, hasRocker, isRunning, switchOffUnpowered } from './power.ts'
import { fail, ok, type Result } from './result.ts'
import { execute } from './terminal.ts'
import { findCableAt, findDevice } from './topology.ts'

export type EndIndex = 0 | 1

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

const withCableEnd = (
  state: GameState,
  cable: Cable,
  end: EndIndex,
  value: CableEnd,
): GameState => {
  const ends: Cable['ends'] = end === 0 ? [value, cable.ends[1]] : [cable.ends[0], value]
  return switchOffUnpowered({
    ...state,
    cables: state.cables.map((item) => (item === cable ? { ...cable, ends } : item)),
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
  }
}
