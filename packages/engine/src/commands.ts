import type { Cable, CableEnd, Device, GameState, PortRef } from './model.ts'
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
  | { readonly type: 'runTerminal'; readonly deviceId: string; readonly input: string }

export type CommandError =
  | 'unknownRoom'
  | 'notHere'
  | 'endAlreadyPlugged'
  | 'endNotPlugged'
  | 'portOccupied'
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
      cable.id === cableId && cable.kind === 'patch' && cable.roomId === state.currentRoomId,
  )

const withCableEnd = (
  state: GameState,
  cable: Cable,
  end: EndIndex,
  value: CableEnd,
): GameState => {
  const ends: Cable['ends'] = end === 0 ? [value, cable.ends[1]] : [cable.ends[0], value]
  return {
    ...state,
    cables: state.cables.map((item) => (item === cable ? { ...cable, ends } : item)),
  }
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

      return ok(withCableEnd(state, cable, command.end, null))
    }

    case 'runTerminal': {
      const device = findDeviceHere(state, command.deviceId)

      if (!device) {
        return fail('notHere')
      }

      if (device.kind !== 'workstation') {
        return fail('noTerminal')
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
