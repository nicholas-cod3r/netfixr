import { parseIp } from './address.ts'
import type { GameState, Goal } from './model.ts'
import { ping } from './network.ts'
import { findDevice } from './topology.ts'

const isMet = (state: GameState, goal: Goal): boolean => {
  const device = findDevice(state, goal.deviceId)
  const target = parseIp(goal.target)
  return device !== undefined && target !== null && ping(state, device, target) === 'reply'
}

/** Judges the resulting state, never the steps, so every working solution is accepted. */
export const isSolved = (state: GameState, goals: readonly Goal[]): boolean =>
  goals.every((goal) => isMet(state, goal))
