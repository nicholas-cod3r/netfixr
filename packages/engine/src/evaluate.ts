import { classifyAddress, parseIp } from './address.ts'
import type { GameState, Goal } from './model.ts'
import { resolve } from './names.ts'
import { ping } from './network.ts'
import { isRunning } from './power.ts'
import { findPrinter } from './printing.ts'
import { findDevice } from './topology.ts'

/**
 * A device that has been given an address of the internet answers in place of the real owner, which
 * is not what the goal means.
 */
const isImpersonated = (state: GameState, target: number): boolean =>
  classifyAddress(target) === 'public' &&
  state.devices.some(({ network }) => network !== undefined && parseIp(network.ip) === target)

const isMet = (state: GameState, goal: Goal): boolean => {
  const device = findDevice(state, goal.deviceId)

  if (!device) {
    return false
  }

  if (goal.type === 'isRunning') {
    return isRunning(state, device)
  }

  if (goal.type === 'canPrint') {
    // Nobody has to wait for a printer to get warm.
    return findPrinter(state, device)?.id === goal.printerId
  }

  const target = resolve(state, device, goal.target)
  return (
    target.type === 'found' &&
    !isImpersonated(state, target.address) &&
    ping(state, device, target.address) === 'reply'
  )
}

/** Judges the resulting state, never the steps, so every working solution is accepted. */
export const isSolved = (state: GameState, goals: readonly Goal[]): boolean =>
  goals.every((goal) => isMet(state, goal))
