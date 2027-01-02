import { classifyAddress, parseIp } from './address.ts'
import { findOpenRouter } from './browser.ts'
import { dropAddress, settleAddresses } from './dhcp.ts'
import { canWrite } from './files.ts'
import type { Condition, Device, GameState, Goal } from './model.ts'
import { resolve } from './names.ts'
import { hasLink, isOnline, ping } from './network.ts'
import { isRunning, isSupplied } from './power.ts'
import { findPrinter } from './printing.ts'
import { findSegment } from './segment.ts'
import { findCableAt, findDevice } from './topology.ts'

/**
 * A device that has been given an address of the internet answers in place of the real owner, which
 * is not what the goal means.
 */
const isImpersonated = (state: GameState, target: number): boolean =>
  classifyAddress(target) === 'public' &&
  state.devices.some(({ network }) => network !== undefined && parseIp(network.ip) === target)

const canReach = (state: GameState, device: Device, name: string): boolean => {
  const target = resolve(state, device, name)
  return (
    target.type === 'found' &&
    !isImpersonated(state, target.address) &&
    ping(state, device, target.address) === 'reply'
  )
}

const suppliesInternet = (state: GameState, router: Device): boolean =>
  isOnline(state, router) &&
  router.network?.ip === router.sticker &&
  findSegment(state, router).some(({ kind }) => kind === 'switch')

const isEditing = (state: GameState, { id }: Device, path: string): boolean => {
  const editor = state.terminals[id]?.editor
  return editor?.path === path && canWrite(path, editor.asRoot)
}

const hasCurrentAddress = (state: GameState, device: Device): boolean => {
  const asked = settleAddresses(dropAddress(state, device))
  return findDevice(asked, device.id)?.network?.ip === device.network?.ip
}

const isMetBy = (
  state: GameState,
  device: Device,
  condition: Exclude<Condition, { type: 'isSound' }>,
): boolean => {
  switch (condition.type) {
    case 'isRunning':
      return isRunning(state, device)
    case 'canReach':
      return canReach(state, device, condition.target)
    case 'canPrint':
      // Nobody has to wait for a printer to get warm.
      return findPrinter(state, device)?.id === condition.printerId
    case 'hasPower':
      return isSupplied(state, device)
    case 'hasLink':
      return hasLink(state, device)
    case 'isConnected':
      return findCableAt(state, condition)?.ends.every((end) => end !== null) === true
    case 'isOnline':
      return suppliesInternet(state, device)
    case 'isOpen':
      return state.devices.some((browser) => findOpenRouter(state, browser) === device)
    case 'isEditing':
      return isEditing(state, device, condition.path)
    case 'hasCurrentAddress':
      return hasCurrentAddress(state, device)
  }
}

export const isMet = (state: GameState, condition: Condition): boolean => {
  if (condition.type === 'isSound') {
    const cable = state.cables.find(({ id }) => id === condition.cableId)
    return !!cable && !cable.brokenWires?.length
  }

  const device = findDevice(state, condition.deviceId)
  return !!device && isMetBy(state, device, condition)
}

/** Judges the resulting state, never the steps, so every working solution is accepted. */
export const isSolved = (state: GameState, goals: readonly Goal[]): boolean =>
  goals.every((goal) => isMet(state, goal))
